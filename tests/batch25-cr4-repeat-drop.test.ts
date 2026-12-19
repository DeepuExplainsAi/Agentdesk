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

// Review finding (66247ab, server/providers.ts): a resumed provider that repeats only the stored partial and
// then drops leaves the new answer empty. The turn must keep the partial and stay resumable (Continue).
const SHOWN = 'The first part of the answer is already on screen. ';

it('a resumed stream that repeats only the stored partial and then drops keeps the partial and stays resumable', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-cr4-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  let calls = 0;
  const server = createServer(async (req, res) => {
    for await (const _ of req) void _;
    calls++;
    res.setHeader('Content-Type', 'text/event-stream');
    res.write('data: {"choices":[{"delta":{"content":"' + SHOWN + '"}}]}\n\n');
    setTimeout(() => res.destroy(), 30);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Repeat fixture',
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
      id: 'repeat-turn',
      agentId: agent.id,
      conversationId: agent.id,
      clientMessageId: 'repeat-turn',
      text: 'Explain the plan.',
      status: 'running',
      queueOrder: 0,
      createdAt: 9,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    const signal = new AbortController().signal;
    let first: any;
    await runtime.external!(
      core.require<any>('agents', agent.id),
      d,
      () => undefined,
      signal,
    ).catch((e) => (first = e));
    expect(first?.streamBreak).toBe(true);
    // The stored partial is the shown text; the resumed provider repeats it and drops again.
    core.message({
      id: 'repeat-reply',
      conversationId: agent.id,
      agentId: agent.id,
      role: 'assistant',
      deliveryId: d.id,
      provider: provider.id,
      model: 'fixture',
      text: SHOWN,
      status: 'stopped',
      createdAt: 10,
      pinned: false,
    } as any);
    let second: any;
    await runtime.external!(
      core.require<any>('agents', agent.id),
      { ...d, resumed: true, status: 'running' } as Delivery,
      () => undefined,
      signal,
    ).catch((e) => (second = e));
    expect(calls).toBe(2);
    expect(second?.streamBreak).toBe(true);
  } finally {
    server.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
