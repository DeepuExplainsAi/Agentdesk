import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Routines } from '../server/routines';

// Spec file 01 row 88 (AUD-01-088): the routine timer sleeps until the earliest due run, clamped to 2 s to 60 s.
// A due one-time routine fires at that clamp, not on a fixed 10-second tick.
it('a one-time routine due in 1.5 s fires within about 2 s, not at the old fixed 10 s tick', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-routine-timer-'));
  const core = new Core(new Store(dir));
  const routines = new Routines(core);
  try {
    const a = await core.execute('agent.create', { name: 'Timer' });
    const saved = await core.execute('routine.save', {
      agentId: a.id,
      name: 'Once',
      prompt: 'Ping',
      kind: 'once',
      time: '09:00',
      timezone: 'UTC',
      startAt: Date.now() + 1500,
      enabled: true,
    });
    const started = Date.now();
    await vi.waitFor(() => expect(core.store.get<any>('routines', saved.id)?.enabled).toBe(false), {
      timeout: 6000,
      interval: 100,
    });
    expect(Date.now() - started).toBeLessThan(6000);
  } finally {
    routines.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
