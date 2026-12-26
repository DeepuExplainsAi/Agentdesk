import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

// Spec file 00, row 249: one writer per folder. Decision (task_plan.md): the write target of a turn is the
// working folder of its runner definition (runners[provider].cwd, AUD-00-087 A). A queued turn whose folder is
// held waits; a turn on another folder is not blocked.
let dir: string;
let core: Core;
let runtime: Runtime;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-folder-lock-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
});
afterEach(async () => {
  await runtime.close();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function queuedTurn(agentId: string, id: string) {
  core.delivery({
    id,
    agentId,
    conversationId: agentId,
    clientMessageId: id,
    text: 'hello',
    status: 'queued',
    queueOrder: 0,
    createdAt: Date.now(),
    lane: 'main',
  } as any);
}

it('keeps a queued turn waiting while its folder is held, and does not block another folder', async () => {
  const folderA = join(dir, 'a');
  const folderB = join(dir, 'b');
  mkdirSync(folderA);
  mkdirSync(folderB);
  core.store.put('runners', { id: 'runner-a', cwd: folderA });
  core.store.put('runners', { id: 'runner-b', cwd: folderB });
  const first = await core.execute('agent.create', { name: 'First' });
  const second = await core.execute('agent.create', { name: 'Second' });
  core.store.put('agents', { ...first, provider: 'runner-a' });
  core.store.put('agents', { ...second, provider: 'runner-b' });
  queuedTurn(first.id, 'turn-held');

  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  const held = runtime.folderGate.tryEnter({ agentId: 'someone', folder: folderA });
  expect(held).not.toBeNull();
  await runtime.drain();
  expect(runtime.active.size).toBe(0);
  await settle();
  expect(core.snapshot().deliveries.find((d: any) => d.id === 'turn-held')?.status).toBe('queued');

  const statusOf = (id: string) => core.snapshot().deliveries.find((d: any) => d.id === id)?.status;
  queuedTurn(second.id, 'turn-other');
  await runtime.drain();
  await settle();
  expect(statusOf('turn-other')).not.toBe('queued');

  held!.release();
  await runtime.drain();
  await settle();
  expect(statusOf('turn-held')).not.toBe('queued');
});
