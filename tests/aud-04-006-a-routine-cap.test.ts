import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Routines, ROUTINES_PER_AGENT_CAP } from '../server/routines';

// Spec file 04 section 6 (AUD-04-006-A): up to 64 routines per agent. A new routine past the cap is refused, not evicted.
// Editing an existing routine is not a new routine, and another agent's count is separate.
let dir: string;
let core: Core;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-routine-cap-'));
  core = new Core(new Store(dir));
  new Routines(core);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const save = (agentId: string, name: string, id?: string) =>
  core.execute('routine.save', {
    ...(id ? { id } : {}),
    name,
    agentId,
    prompt: 'cap-prompt',
    kind: 'daily',
    time: '09:00',
    cron: '',
    timezone: 'UTC',
    enabled: false,
    startAt: Date.now() + 3600000,
  });

it('declares 64 routines per agent', () => {
  expect(ROUTINES_PER_AGENT_CAP).toBe(64);
});

it('refuses the 65th routine for one agent, allows editing at the cap, and frees a slot on delete', async () => {
  const agent = (await core.execute('agent.create', { name: 'Cap agent', provider: 'demo', model: 'demo-v1' })) as any;
  const other = (await core.execute('agent.create', { name: 'Other agent', provider: 'demo', model: 'demo-v1' })) as any;
  const saved: any[] = [];
  for (let i = 0; i < 64; i++) saved.push(await save(agent.id, `routine ${i}`));
  await expect(save(agent.id, 'one too many')).rejects.toThrow('64');
  const edited = (await save(agent.id, 'routine 0 edited', saved[0].id)) as any;
  expect(edited.name).toBe('routine 0 edited');
  expect(((await save(other.id, 'other agent routine')) as any).agentId).toBe(other.id);
  await core.execute('routine.delete', { id: saved[1].id });
  await save(agent.id, 'fits again');
  await expect(save(agent.id, 'over again')).rejects.toThrow('64');
});
