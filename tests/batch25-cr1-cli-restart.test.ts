import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

// Review finding (66247ab, server/runtime.ts): crash resume is on for stateless CLI runners that ran no
// tools. A CLI resume starts a fresh process with no session, so its full answer is added on top of the
// saved part. A CLI turn cut by a crash is not resumable. Live HTTP text-only turns still are.
let core: Core, runtime: Runtime, dir: string;
beforeEach(() => {
  vi.stubEnv('AGENTDESK_TEST_HOOKS', '1');
  dir = mkdtempSync(join(tmpdir(), 'ad-cr1-'));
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

async function crashOn(providerId: string) {
  core.store.put('providers', {
    id: providerId,
    name: providerId,
    kind: providerId.startsWith('cli') ? 'cli' : 'openai',
    models: [],
  });
  const a = await core.execute('agent.create', {
    name: 'Crash',
    provider: 'demo',
    model: 'demo-v1',
  });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Turn cut by the crash.',
    clientMessageId: 'cr1-' + providerId,
  });
  for (let i = 0; i < 400 && core.getDelivery(d.id).status !== 'complete'; i++)
    await new Promise((r) => setTimeout(r, 25));
  const reply = core
    .snapshot()
    .messages.find((m) => m.deliveryId === d.id && m.role === 'assistant')!;
  core.delivery({ ...core.getDelivery(d.id), status: 'running', provider: providerId });
  core.message({ ...reply, text: 'Partial answer', status: 'streaming' });
  runtime.close();
  await new Promise((r) => setTimeout(r, 30));
  core.store.close();
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  return d.id;
}

it('a stateless CLI turn cut by a crash is not resumable', async () => {
  const id = await crashOn('cli-fixture');
  expect(core.getDelivery(id).status).toBe('stopped');
  expect(core.getDelivery(id).resumable).toBe(false);
});

it('a live HTTP text-only turn cut by a crash stays resumable', async () => {
  const id = await crashOn('live-fixture');
  expect(core.getDelivery(id).resumable).toBe(true);
});
