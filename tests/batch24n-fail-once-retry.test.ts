import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

let core: Core, runtime: Runtime, dir: string;
beforeEach(() => {
  vi.stubEnv('AGENTDESK_TEST_HOOKS', '1');
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '1');
  dir = mkdtempSync(join(tmpdir(), 'ad-fail-once-'));
  core = new Core(new Store(dir));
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

it('the fail-once hook fails the first answer; Retry replaces it in place with the demo answer', async () => {
  const a = await core.execute('agent.create', {
    name: 'Once',
    provider: 'demo',
    model: 'demo-v1',
  });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: '[[demo-fail-once]] Retry in place',
    clientMessageId: 'once-1',
  });
  expect((await settled(d.id)).status).toBe('error');
  const failed = core
    .snapshot()
    .messages.find((m) => m.deliveryId === d.id && m.role === 'assistant');
  expect(failed?.status).toBe('error');

  await core.execute('delivery.retry', { id: d.id, clientMessageId: 'once-retry' });
  expect((await settled(d.id)).status).toBe('complete');
  const replies = core
    .snapshot()
    .messages.filter((m) => m.deliveryId === d.id && m.role === 'assistant');
  expect(replies).toHaveLength(1);
  expect(replies[0].id).toBe(failed!.id);
  expect(replies[0].status).toBe('complete');
  expect(replies[0].text).toContain('I received your message');
});
