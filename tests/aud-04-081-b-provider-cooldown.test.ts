import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders } from '../server/providers';
import type { Delivery } from '../shared/types';

// Spec file 04, row 185: a rate-limited account is held for the server's Retry-After delay, failover
// uses the next account, and the held account is tried again once the delay has passed.
it('holds a rate-limited key for the Retry-After delay, fails over, and retries the key after it', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-cooldown-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  const auths: string[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    const auth = String(req.headers.authorization || '');
    auths.push(auth);
    if (auth === 'Bearer k1') {
      res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '30' });
      res.end('{"error":{"code":"rate_limit_exceeded"}}');
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  let clock = 1000000;
  const spy = vi.spyOn(Date, 'now').mockImplementation(() => clock);
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Cooldown Fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['fixture'],
    });
    secrets.set('pool-' + provider.id, JSON.stringify(['k1', 'k2']));
    const agent = await core.execute('agent.create', {
      name: 'Agent',
      provider: provider.id,
      model: 'fixture',
    });
    core.store.put('providerContexts', { id: provider.id, mode: 'size', tokens: 4096 });
    const turn = async (id: string) => {
      const d = {
        id,
        agentId: agent.id,
        conversationId: agent.id,
        clientMessageId: id,
        text: 'hello',
        status: 'running',
        queueOrder: 0,
        createdAt: clock,
        lane: 'main',
      } as Delivery;
      core.delivery(d);
      const before = auths.length;
      await runtime.external!(agent as any, d, () => {}, new AbortController().signal);
      return auths.slice(before);
    };

    // First turn: k1 is refused with Retry-After 30, so k2 answers.
    expect(await turn('t1')).toEqual(['Bearer k1', 'Bearer k2']);

    // One second later k1 is still held; only k2 is used.
    clock += 1000;
    expect(await turn('t2')).toEqual(['Bearer k2']);

    // The hold ends after Retry-After (30000 ms) plus at most the 1000 ms positive jitter.
    clock = 1000000 + 30000 + 1000;
    expect(await turn('t3')).toEqual(['Bearer k1', 'Bearer k2']);
  } finally {
    spy.mockRestore();
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
}, 30000);
