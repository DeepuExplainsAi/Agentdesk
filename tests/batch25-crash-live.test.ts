import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

// Batch 25 K2: a live-provider turn cut by a crash reopens as interrupted with its partial answer and one
// resume action. A turn that already ran tools is not resumable, so a resume cannot repeat tool side effects.
let core: Core, runtime: Runtime, dir: string;
beforeEach(() => {
  vi.stubEnv('AGENTDESK_TEST_HOOKS', '1');
  dir = mkdtempSync(join(tmpdir(), 'ad-crash-live-'));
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

let turns = 0;
async function crashWith(extra: Record<string, unknown>) {
  const a = await core.execute('agent.create', {
    name: 'Live crash',
    provider: 'demo',
    model: 'demo-v1',
  });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Live turn cut by the crash.',
    clientMessageId: 'live-crash-' + ++turns,
  });
  for (let i = 0; i < 400 && core.getDelivery(d.id).status !== 'complete'; i++)
    await new Promise((r) => setTimeout(r, 25));
  const reply = core
    .snapshot()
    .messages.find((m) => m.deliveryId === d.id && m.role === 'assistant')!;
  // What the store holds when the app is killed mid-turn: a live provider, running, with a streaming answer.
  core.delivery({
    ...core.getDelivery(d.id),
    status: 'running',
    provider: 'live-fixture',
    ...extra,
  });
  core.message({ ...reply, text: 'Partial live answer', status: 'streaming' });
  runtime.close();
  await new Promise((r) => setTimeout(r, 30));
  core.store.close();
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  return d.id;
}

it('a live-provider turn cut by a crash reopens with its partial answer and one resume action', async () => {
  const id = await crashWith({});
  const delivery = core.getDelivery(id);
  const reply = core
    .snapshot()
    .messages.find((m) => m.deliveryId === id && m.role === 'assistant')!;
  expect(delivery.status).toBe('stopped');
  expect(delivery.resumable).toBe(true);
  expect(reply.status).toBe('stopped');
  expect(reply.interrupted).toBe(true);
  expect(reply.text).toBe('Partial live answer');
});

it('a live-provider turn that already ran tools is not resumable', async () => {
  const id = await crashWith({
    workSteps: [
      {
        id: 'step-1',
        sequence: 1,
        tool: 'workspace.search',
        inputShape: {},
        outcome: 'done',
        durationMs: 5,
        startedAt: 1,
      },
    ],
  });
  expect(core.getDelivery(id).status).toBe('stopped');
  expect(core.getDelivery(id).resumable).toBe(false);
});
