import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders, openAIStream } from '../server/providers';
import type { Delivery, Message } from '../shared/types';

const gate = vi.hoisted(() => ({
  onLookup: () => {},
  sent: [] as string[],
  urls: [] as string[],
  authorizations: [] as (string | undefined)[],
}));
vi.mock('node:dns/promises', () => ({
  lookup: async () => {
    gate.onLookup();
    return [{ address: '8.8.8.8', family: 4 }];
  },
}));
vi.mock('undici', async (original) => {
  const actual = await original<typeof import('undici')>();
  return {
    ...actual,
    fetch: async (url: string, init: { body: string; headers?: Record<string, string> }) => {
      gate.urls.push(String(url));
      gate.authorizations.push(init.headers?.Authorization);
      gate.sent.push(init.body);
      return new actual.Response(
        'data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n',
        { status: 200, headers: { 'content-type': 'text/event-stream' } },
      );
    },
  };
});

it.each([1, 2])(
  'revalidates after DNS, rebuilding once and refusing on change %i',
  async (changes) => {
    vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '0');
    gate.sent = [];
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-history-dns-'));
    const core = new Core(new Store(dir)),
      runtime = new Runtime(core),
      secrets = new Secrets(core.store);
    try {
      registerProviders(core, secrets, runtime, {});
      const p = await core.execute('provider.save', {
        name: 'Fixture',
        baseUrl: 'https://public.example/v1',
        models: ['fixture'],
      });
      const agent = await core.execute('agent.create', {
        name: 'Agent',
        provider: p.id,
        model: 'fixture',
      });
      core.store.put('providerContexts', { id: p.id, mode: 'size', tokens: 4096 });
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
      gate.onLookup = () => {
        if (remaining) {
          const id = 'm' + (changes - remaining--);
          const row = core.getMessage(id);
          core.message({ ...row, deletedAt: Date.now(), text: '' });
        }
      };
      const task = openAIStream(core, secrets, agent, d, () => {}, new AbortController().signal);
      if (changes === 2) {
        await expect(task).rejects.toThrow('history changed');
        expect(gate.sent).toHaveLength(0);
        expect(core.store.get('compactions', 'compact-' + agent.id)).toBeUndefined();
      } else {
        await task;
        expect(gate.sent).toHaveLength(1);
        expect(gate.sent[0]).not.toContain('private-0');
        expect(JSON.stringify(core.store.get('compactions', 'compact-' + agent.id))).not.toContain(
          'private-0',
        );
      }
    } finally {
      gate.onLookup = () => {};
      runtime.close();
      core.store.close();
      rmSync(dir, { recursive: true, force: true });
      vi.unstubAllEnvs();
    }
  },
);

it('keeps the selected endpoint and credential paired during a history retry', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '0');
  gate.sent = [];
  gate.urls = [];
  gate.authorizations = [];
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-endpoint-history-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  try {
    registerProviders(core, secrets, runtime, {});
    const p = await core.execute('provider.save', {
      name: 'Fixture',
      baseUrl: 'https://old.example/v1',
      models: ['fixture'],
    });
    const a = await core.execute('agent.create', {
      name: 'Agent',
      provider: p.id,
      model: 'fixture',
    });
    const d = {
      id: 'turn',
      agentId: a.id,
      conversationId: a.id,
      clientMessageId: 'turn',
      text: 'Latest',
      status: 'running',
      queueOrder: 0,
      createdAt: 9,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    core.message({
      id: 'message',
      conversationId: a.id,
      agentId: a.id,
      role: 'assistant',
      text: 'old',
      status: 'complete',
      createdAt: 1,
      pinned: false,
    } as Message);
    let once = true;
    gate.onLookup = () => {
      if (!once) return;
      once = false;
      const row = core.getMessage('message');
      core.message({ ...row, deletedAt: Date.now(), text: '' });
      core.store.put('providers', { ...p, baseUrl: 'https://new.example/v1' });
      secrets.set('provider-' + p.id, 'new-key');
    };
    await openAIStream(core, secrets, a, d, () => {}, new AbortController().signal, 'old-key');
    expect(gate.urls).toEqual(['https://old.example/v1/chat/completions']);
    expect(gate.authorizations).toEqual(['Bearer old-key']);
  } finally {
    gate.onLookup = () => {};
    runtime.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
