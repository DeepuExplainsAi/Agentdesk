import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders, openAIStream } from '../server/providers';
import type { Delivery, Message } from '../shared/types';

it.each([1, 2])(
  'protects outbound history when it changes %i time(s) during preparation',
  async (changes) => {
    vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-history-send-'));
    const core = new Core(new Store(dir)),
      runtime = new Runtime(core),
      secrets = new Secrets(core.store);
    const requests: string[] = [];
    const server = createServer(async (req, res) => {
      let body = '';
      for await (const c of req) body += c;
      requests.push(body);
      res.setHeader('Content-Type', 'text/event-stream');
      res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    try {
      registerProviders(core, secrets, runtime, {});
      const provider = await core.execute('provider.save', {
        name: 'Fixture',
        baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
        models: ['fixture'],
      });
      const agent = await core.execute('agent.create', {
        name: 'Agent',
        provider: provider.id,
        model: 'fixture',
      });
      core.store.put('providerContexts', { id: provider.id, mode: 'size', tokens: 4096 });
      const d = {
        id: 'turn',
        agentId: agent.id,
        conversationId: agent.id,
        clientMessageId: 'turn',
        text: 'Latest',
        status: 'running',
        queueOrder: 0,
        createdAt: 9,
        lane: 'main',
      } as Delivery;
      core.delivery(d);
      for (let i = 0; i < 4; i++)
        core.message({
          id: 'm' + i,
          conversationId: agent.id,
          agentId: agent.id,
          role: 'assistant',
          text: `private-${i}:` + 'x'.repeat(5000),
          status: 'complete',
          createdAt: i,
          pinned: false,
        } as Message);
      let remaining = changes;
      core.events.on('change', () => {
        if (remaining && core.getDelivery(d.id).contextState === 'compacting') {
          const id = 'm' + (changes - remaining);
          remaining--;
          setImmediate(() => {
            const row = core.getMessage(id);
            core.message({ ...row, deletedAt: Date.now(), text: '' });
          });
        }
      });
      const work = openAIStream(core, secrets, agent, d, () => {}, new AbortController().signal);
      if (changes === 2) {
        await expect(work).rejects.toThrow('history changed');
        expect(requests).toHaveLength(0);
      } else {
        await work;
        expect(requests).toHaveLength(1);
        expect(requests[0]).not.toContain('private-0');
        expect(JSON.stringify(core.store.get('compactions', 'compact-' + agent.id))).not.toContain(
          'private-0',
        );
      }
    } finally {
      runtime.close();
      core.store.close();
      server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
      rmSync(dir, { recursive: true, force: true });
      vi.unstubAllEnvs();
    }
  },
);
