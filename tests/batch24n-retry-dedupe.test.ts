import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';

let core: Core, runtime: Runtime, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-retry-dedupe-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  runtime = new Runtime(core);
});
afterEach(async () => {
  runtime.close();
  await new Promise((r) => setTimeout(r, 30));
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
async function settled(id: string) {
  for (let i = 0; i < 400; i++) {
    const d = core.getDelivery(id);
    if (['complete', 'error', 'stopped'].includes(d.status)) return d;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('delivery did not settle');
}

it('a double Retry with the same request id sends one request and both calls return the same turn', async () => {
  registerProviders(core, secrets, runtime, { openRouterKey: 'fixture-key' });
  const a = await core.execute('agent.create', {
    name: 'Dedupe retry',
    provider: 'openrouter-env',
    model: 'openrouter/auto',
  });
  let providerCalls = 0;
  runtime.external = async (_a, _d, delta) => {
    providerCalls++;
    if (providerCalls === 1) throw new Error('upstream dropped');
    delta('Second answer');
  };
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Retry once please',
    clientMessageId: 'dedupe-turn-1',
  });
  expect((await settled(d.id)).status).toBe('error');

  // Count re-enqueues: each one is a request that reaches the runner.
  let enqueues = 0;
  const original = core.onEnqueue;
  core.onEnqueue = (agentId, conversationId) => {
    enqueues++;
    original?.(agentId, conversationId);
  };

  const [first, second] = await Promise.allSettled([
    core.execute('delivery.retry', { id: d.id, clientMessageId: 'retry-request-A' }),
    core.execute('delivery.retry', { id: d.id, clientMessageId: 'retry-request-A' }),
  ]);
  expect(first.status).toBe('fulfilled');
  expect(second.status).toBe('fulfilled');
  expect((first as PromiseFulfilledResult<any>).value.id).toBe(d.id);
  expect((second as PromiseFulfilledResult<any>).value.id).toBe(d.id);
  expect(enqueues).toBe(1);

  expect((await settled(d.id)).status).toBe('complete');
  expect(providerCalls).toBe(2);
  const replies = core
    .snapshot()
    .messages.filter((m) => m.deliveryId === d.id && m.role === 'assistant');
  expect(replies).toHaveLength(1);
  expect(replies[0].text).toBe('Second answer');
});
