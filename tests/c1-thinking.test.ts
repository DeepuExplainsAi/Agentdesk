import { it, expect, vi, beforeEach } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders, openAIStream } from '../server/providers';
import type { Delivery } from '../shared/types';

// Reasoning text from a provider stream goes to the thinking channel; the answer stays on the answer channel.
it('reasoning deltas reach the thinking channel and never the answer', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-c1-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  const server = createServer(async (req, res) => {
    for await (const _ of req) void _;
    res.setHeader('Content-Type', 'text/event-stream');
    res.end(
      [
        'data: {"choices":[{"delta":{"reasoning_content":"Checking the "}}]}',
        'data: {"choices":[{"delta":{"reasoning_content":"units first."}}]}',
        'data: {"choices":[{"delta":{"content":"Answer: 42."}}]}',
        'data: [DONE]',
        '',
      ].join('\n\n'),
    );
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
      text: 'What is 6 times 7?',
      status: 'running',
      queueOrder: 0,
      createdAt: 9,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    const thinking: string[] = [];
    const answer: string[] = [];
    await openAIStream(core, secrets, agent, d, (text: string, channel?: 'thinking') => {
      (channel === 'thinking' ? thinking : answer).push(text);
    }, new AbortController().signal);
    expect(thinking.join('')).toBe('Checking the units first.');
    expect(answer.join('')).toBe('Answer: 42.');
  } finally {
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? this.map.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

beforeEach(() => {
  (globalThis as any).localStorage = new MemoryStorage();
});

// The Thinking section's open state is kept per turn and read back after a restart (a fresh module load).
it('a turn keeps its own Thinking open state across a restart; the default is collapsed', async () => {
  const load = () => import('../src/thinking-state');
  let mod = await load();
  expect(mod.thinkingOpen('turn-a')).toBe(false);
  mod.setThinkingOpen('turn-a', true);
  mod.setThinkingOpen('turn-b', false);
  expect(mod.thinkingOpen('turn-b')).toBe(false);
  // Restart: a new module instance reads the same storage.
  mod = await load();
  expect(mod.thinkingOpen('turn-a')).toBe(true);
  expect(mod.thinkingOpen('turn-b')).toBe(false);
  expect(mod.thinkingOpen('turn-c')).toBe(false);
});
