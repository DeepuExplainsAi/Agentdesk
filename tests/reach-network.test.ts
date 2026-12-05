import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Messaging } from '../server/messaging';
it('polls Telegram and receives Slack Socket Mode and Discord gateway events from real loopback fixture servers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-chat-net-')),
    core = new Core(new Store(dir)),
    secrets = new Secrets(core.store),
    calls: any[] = [];
  let base = '';
  const server = createServer(async (req, res) => {
    let text = '';
    for await (const chunk of req) text += chunk;
    calls.push({
      path: req.url,
      method: req.method,
      authorization: req.headers.authorization,
      body: text ? JSON.parse(text) : {},
    });
    res.setHeader('Content-Type', 'application/json');
    if (req.url?.endsWith('/getUpdates'))
      res.end(
        JSON.stringify({
          ok: true,
          result: [
            { update_id: 1, message: { from: { id: 42 }, chat: { id: 100 }, text: 'fixture' } },
          ],
        }),
      );
    else if (req.url === '/apps.connections.open')
      res.end(JSON.stringify({ ok: true, url: base.replace('http', 'ws') + '/slack' }));
    else if (req.url === '/gateway/bot')
      res.end(JSON.stringify({ url: base.replace('http', 'ws') + '/discord' }));
    else res.end('{"ok":true}');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + (server.address() as any).port;
  const wss = new WebSocketServer({ server });
  wss.on('connection', (ws, req) => {
    if (req.url === '/slack')
      ws.send(
        JSON.stringify({
          envelope_id: 'slack-1',
          payload: {
            event: { type: 'message', user: '42', channel: '100', ts: '1', text: 'socket fixture' },
          },
        }),
      );
    else {
      ws.send(JSON.stringify({ op: 10, d: { heartbeat_interval: 60000 } }));
      ws.on('message', (b) => {
        if (JSON.parse(b.toString()).op === 2)
          ws.send(
            JSON.stringify({
              t: 'MESSAGE_CREATE',
              d: {
                id: 'discord-1',
                author: { id: '42', bot: false },
                channel_id: '100',
                content: 'gateway fixture',
              },
            }),
          );
      });
    }
  });
  vi.stubEnv('AGENTDESK_MESSAGING_FIXTURE', base);
  const service = new Messaging(core, secrets);
  try {
    const a = await core.execute('agent.create', { name: 'Fixture' });
    for (const kind of ['telegram', 'slack', 'discord']) {
      const c = await core.execute('messaging.save', {
        kind,
        agentId: a.id,
        allowed: ['42'],
        destination: '100',
        token: 'fixture-bot',
        socketToken: 'fixture-app',
        enabled: true,
      });
      await service.poll(c.id);
    }
    const deadline = Date.now() + 3000;
    while (core.snapshot().deliveries.length < 3 && Date.now() < deadline)
      await new Promise((r) => setTimeout(r, 10));
    expect(core.snapshot().deliveries).toHaveLength(3);
    expect(calls.find((c) => c.path === '/gateway/bot').method).toBe('GET');
    expect(calls.find((c) => c.path === '/apps.connections.open').authorization).toBe(
      'Bearer fixture-app',
    );
    expect(core.store.all('chatThreads')).toHaveLength(3);
  } finally {
    service.close();
    for (const s of wss.clients) s.terminate();
    await new Promise<void>((r) => wss.close(() => r()));
    await new Promise<void>((r) => server.close(() => r()));
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
