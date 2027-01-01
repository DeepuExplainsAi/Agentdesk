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
  dir = mkdtempSync(join(tmpdir(), 'ad-stream-break-'));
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

it('a stream break keeps the partial answer as a stopped turn with one Resume, and Resume does not repeat shown text', async () => {
  const a = await core.execute('agent.create', { name: 'Stream break', provider: 'demo', model: 'demo-v1' });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: '[[demo-stop-after:40]] Explain the stream break in one short paragraph.',
    clientMessageId: 'break-1',
  });
  expect((await settled(d.id)).status).toBe('stopped');
  const before = answerOf(d.id);
  expect(before.status).toBe('stopped');
  expect(before.text).toHaveLength(40);
  expect(before.text).not.toContain('Provider error');
  expect(core.getDelivery(d.id).resumable).toBe(true);

  const resumed = await core.execute('delivery.resume', { id: d.id, clientMessageId: 'resume-1' });
  expect(resumed.id).toBe(d.id);
  expect((await settled(d.id)).status).toBe('complete');
  const after = answerOf(d.id);
  expect(after.status).toBe('complete');
  expect(after.text.startsWith(before.text)).toBe(true);
  expect(after.text.length).toBeGreaterThan(before.text.length);
  // The shown 40 characters appear once: the resumed answer adds only the remaining text.
  expect(after.text.split(before.text).length - 1).toBe(1);
  expect(core.snapshot().messages.filter((m) => m.deliveryId === d.id && m.role === 'assistant')).toHaveLength(1);
});
