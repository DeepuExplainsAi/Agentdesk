import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

let core: Core, runtime: Runtime, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-edit-'));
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

it('editing the last message marks the old turn replaced and stores the edit as the new turn, in the same thread', async () => {
  const a = await core.execute('agent.create', { name: 'Edit turn' });
  runtime.external = async (_a, _d, delta) => delta('Answer');
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Original question',
    clientMessageId: 'turn-1',
  });
  await settled(d.id);
  const threadsBefore = new Set(core.snapshot().messages.map((m) => m.conversationId)).size;

  const edited = await core.execute('message.edit', {
    id: d.id,
    text: 'Edited question',
    clientMessageId: 'edit-1',
  });
  expect(edited.id).not.toBe(d.id);
  expect(edited.text).toBe('Edited question');
  expect((await settled(edited.id)).status).toBe('complete');

  const messages = core.snapshot().messages;
  const oldUser = messages.find((m) => m.id === d.id)!;
  expect(oldUser.replacedBy).toBe(edited.id);
  expect(core.getDelivery(d.id).replacedBy).toBe(edited.id);
  const newUser = messages.find((m) => m.id === edited.id)!;
  expect(newUser.text).toBe('Edited question');
  expect(newUser.replacedBy).toBeUndefined();
  expect(new Set(messages.map((m) => m.conversationId)).size).toBe(threadsBefore);

  // The edit survives a restart of the app on the same data.
  runtime.close();
  await new Promise((r) => setTimeout(r, 30));
  core.store.close();
  core = new Core(new Store(dir));
  const after = core.snapshot().messages;
  expect(after.find((m) => m.id === d.id)?.replacedBy).toBe(edited.id);
  expect(after.find((m) => m.id === edited.id)?.text).toBe('Edited question');
});

it('refuses to edit an earlier turn once a newer turn exists', async () => {
  const a = await core.execute('agent.create', { name: 'Edit turn' });
  runtime.external = async (_a, _d, delta) => delta('Answer');
  const first = await core.execute('message.send', {
    agentId: a.id,
    text: 'First',
    clientMessageId: 'turn-a',
  });
  await settled(first.id);
  const second = await core.execute('message.send', {
    agentId: a.id,
    text: 'Second',
    clientMessageId: 'turn-b',
  });
  await settled(second.id);
  await expect(
    core.execute('message.edit', { id: first.id, text: 'Changed', clientMessageId: 'edit-x' }),
  ).rejects.toThrow('Only the last message can be edited');
});
