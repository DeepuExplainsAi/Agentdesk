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
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '10');
  dir = mkdtempSync(join(tmpdir(), 'ad-crash-'));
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
  for (let i = 0; i < 600; i++) {
    const d = core.getDelivery(id);
    if (['complete', 'error', 'stopped'].includes(d.status)) return d;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('delivery did not settle');
}
const answerOf = (deliveryId: string) =>
  core.snapshot().messages.find((m) => m.deliveryId === deliveryId && m.role === 'assistant')!;

it('a turn cut off by a crash reopens as interrupted with one Continue, and keeps every message', async () => {
  const a = await core.execute('agent.create', { name: 'Crash turn', provider: 'demo', model: 'demo-v1' });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: '[[demo-stop-after:40]] Keep this turn running until the app is killed.',
    clientMessageId: 'crash-1',
  });
  await settled(d.id);
  // What the store holds when the app is killed mid-turn: the delivery is running and the answer is streaming.
  const partial = answerOf(d.id);
  core.delivery({ ...core.getDelivery(d.id), status: 'running' });
  core.message({ ...partial, status: 'streaming' });
  const messagesBefore = core.snapshot().messages.length;
  runtime.close();
  await new Promise((r) => setTimeout(r, 30));
  core.store.close();

  // Reopen the app on the same data.
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  const recovered = answerOf(d.id);
  expect(core.getDelivery(d.id).status).toBe('stopped');
  expect(core.getDelivery(d.id).resumable).toBe(true);
  expect(recovered.status).toBe('stopped');
  expect(recovered.interrupted).toBe(true);
  expect(recovered.text).toBe(partial.text);
  expect(core.snapshot().messages.length).toBe(messagesBefore);

  // One Continue: the same turn finishes and the shown text is kept, not repeated.
  await core.execute('delivery.resume', { id: d.id, clientMessageId: 'continue-1' });
  expect((await settled(d.id)).status).toBe('complete');
  const finished = answerOf(d.id);
  expect(finished.text.startsWith(partial.text)).toBe(true);
  expect(finished.text.split(partial.text).length - 1).toBe(1);
  expect(core.snapshot().messages.length).toBe(messagesBefore);
});
