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
  dir = mkdtempSync(join(tmpdir(), 'ad-retry-'));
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

it('a failed turn retries in place: one user message, one assistant message, the same delivery', async () => {
  registerProviders(core, secrets, runtime, { openRouterKey: 'fixture-key' });
  const a = await core.execute('agent.create', {
    name: 'Retry turn',
    provider: 'openrouter-env',
    model: 'openrouter/auto',
  });
  let calls = 0;
  runtime.external = async (_a, _d, delta) => {
    calls++;
    if (calls === 1) {
      delta('Half');
      throw new Error('upstream dropped');
    }
    delta('Full answer');
  };
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Retry this question',
    clientMessageId: 'turn-1',
  });
  expect((await settled(d.id)).status).toBe('error');
  const retry = await core.execute('delivery.retry', { id: d.id, clientMessageId: 'turn-retry' });
  expect(retry.id).toBe(d.id);
  expect((await settled(d.id)).status).toBe('complete');
  const messages = core.snapshot().messages;
  expect(messages.filter((m) => m.role === 'user' && m.text === 'Retry this question')).toHaveLength(1);
  const replies = messages.filter((m) => m.deliveryId === d.id && m.role === 'assistant');
  expect(replies).toHaveLength(1);
  expect(replies[0].text).toBe('Full answer');
  expect(replies[0].status).toBe('complete');
  expect(messages).toHaveLength(2);
});
