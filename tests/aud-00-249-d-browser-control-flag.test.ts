import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';

// Spec file 00, row 249: browser exclusive-control locks in the turn drain.
// Decision (task_plan.md): the turn record carries `browserControl`; the drain passes it to the gate as the browser
// request. A flagged turn waits while another holds the browser; an unflagged turn is never blocked by the browser lock.
let dir: string;
let core: Core;
let runtime: Runtime;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-browser-control-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
});
afterEach(async () => {
  await runtime.close();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function queuedTurn(agentId: string, id: string, browserControl?: boolean) {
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
    browserControl,
  } as any);
}

it('keeps a browser-control turn queued while the browser is held, and does not block a turn without the flag', async () => {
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

  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));
  const statusOf = (id: string) => core.snapshot().deliveries.find((d: any) => d.id === id)?.status;

  const held = runtime.folderGate.tryEnter({ agentId: 'someone', browser: true });
  expect(held).not.toBeNull();

  queuedTurn(first.id, 'turn-browser', true);
  await runtime.drain();
  await settle();
  expect(statusOf('turn-browser')).toBe('queued');

  queuedTurn(second.id, 'turn-plain');
  await runtime.drain();
  await settle();
  expect(statusOf('turn-plain')).not.toBe('queued');

  held!.release();
  await runtime.drain();
  await settle();
  expect(statusOf('turn-browser')).not.toBe('queued');
});
