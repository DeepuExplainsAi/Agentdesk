import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { applyRoutineRunRetention, defaultRetentionPolicy } from '../server/data-retention';

// 0.96.7 delta (DLT-FEAT-05, kind routine_workflow_history, routine runs part): finished routine runs (succeeded,
// failed, interrupted, cancelled) are archived after archiveDays and deleted after deleteDays, counted from the run's
// last update. Queued, running and needs-attention runs are outside the pass.
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 3);

it('archives and deletes finished routine runs by age, leaves open runs, and needs the kind selected', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-retention-routine-'));
  const core = new Core(new Store(dir));
  const run = (runId: string, status: string, ageDays: number) =>
    core.store.put('routineRuns', { id: runId, routineId: 'rt', scheduledAt: NOW - ageDays * DAY, status, updatedAt: NOW - ageDays * DAY } as any);
  try {
    run('rr-archive', 'succeeded', 20);
    run('rr-delete', 'cancelled', 45);
    run('rr-fresh', 'interrupted', 2);
    run('rr-open', 'needs_attention', 90);
    const policy = { ...defaultRetentionPolicy(), enabled: true, kinds: ['routine_workflow_history' as const] };
    const out = applyRoutineRunRetention(core, policy, NOW);
    expect(out.archived).toEqual(['rr-archive']);
    expect(out.deleted).toEqual(['rr-delete']);
    expect(out.kept).toBe(1);
    expect(core.store.get<any>('routineRuns', 'rr-archive').archived).toBe(true);
    expect(core.store.get<any>('routineRuns', 'rr-delete')).toBeUndefined();
    expect(core.store.get<any>('routineRuns', 'rr-open').status).toBe('needs_attention');
    expect(core.store.get<any>('routineRuns', 'rr-open').archived).toBeUndefined();
    const off = applyRoutineRunRetention(core, { ...policy, kinds: ['side_threads'] }, NOW);
    expect(off).toEqual({ archived: [], deleted: [], kept: 0 });
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
