import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect, vi } from 'vitest';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Routines } from '../server/routines';
import { commandSchemas } from '../shared/contracts';

// 0.96.7 delta (DLT-ADD-04): a routine can end at a set time. A due run after the end time is not
// started, and the routine is disabled.
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/routine-end-'))));
}

it('routine.save accepts an optional positive end time', () => {
  const schema = (commandSchemas as any)['routine.save'];
  const base = { name: 'R', agentId: 'a1', prompt: 'p', kind: 'daily', time: '09:00', timezone: 'UTC', startAt: 1000 };
  expect(schema.safeParse(base).success).toBe(true);
  expect(schema.safeParse({ ...base, endsAt: 5000 }).success).toBe(true);
  expect(schema.safeParse({ ...base, endsAt: 0 }).success).toBe(false);
});

it('a due run after the end time is not started and the routine is disabled', async () => {
  const core = workspace();
  const routines = new Routines(core);
  const agent = await core.execute('agent.create', { name: 'Ender' });
  const saved = await core.execute('routine.save', {
    name: 'Ends soon',
    agentId: agent.id,
    prompt: 'Summarize',
    kind: 'daily',
    time: '09:00',
    timezone: 'UTC',
    startAt: Date.now(),
    endsAt: Date.now() + 60_000 * 60 * 24 * 365 * 10,
  });
  const enqueue = vi.spyOn(core, 'enqueue');
  // Move the end time before the next run.
  core.store.put('routines', { ...core.require<any>('routines', saved.id), endsAt: saved.nextRun - 1 });
  routines.tick(saved.nextRun);
  expect(enqueue).not.toHaveBeenCalled();
  expect(core.require<any>('routines', saved.id).enabled).toBe(false);
  routines.timer && clearTimeout(routines.timer);
  core.store.close();
});

it('a due run before the end time still starts', async () => {
  const core = workspace();
  const routines = new Routines(core);
  const agent = await core.execute('agent.create', { name: 'Runner' });
  const saved = await core.execute('routine.save', {
    name: 'Still running',
    agentId: agent.id,
    prompt: 'Summarize',
    kind: 'daily',
    time: '09:00',
    timezone: 'UTC',
    startAt: Date.now(),
    endsAt: Date.now() + 60_000 * 60 * 24 * 365 * 10,
  });
  const enqueue = vi.spyOn(core, 'enqueue');
  routines.tick(saved.nextRun);
  expect(enqueue).toHaveBeenCalledTimes(1);
  routines.timer && clearTimeout(routines.timer);
  core.store.close();
});
