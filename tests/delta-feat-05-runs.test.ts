import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { applyWorkflowRunRetention, defaultRetentionPolicy } from '../server/data-retention';

// 0.96.7 delta (DLT-FEAT-05, kind routine_workflow_history, workflow runs part): finished runs (done, failed, stopped)
// are archived after archiveDays and deleted after deleteDays, counted from the run's creation. Active runs stay.
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 3);

it('archives and deletes finished workflow runs by age, leaves active runs, and needs the kind selected', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-retention-runs-'));
  const core = new Core(new Store(dir));
  const run = (id: string, status: string, ageDays: number) =>
    core.store.put('runs', { id, workflowId: 'wf', graph: { nodes: [], edges: [] }, status, steps: [], createdAt: NOW - ageDays * DAY } as any);
  try {
    run('r-archive', 'done', 20);
    run('r-delete', 'failed', 45);
    run('r-fresh', 'stopped', 2);
    run('r-active', 'running', 90);
    const policy = { ...defaultRetentionPolicy(), enabled: true, kinds: ['routine_workflow_history' as const] };
    const out = applyWorkflowRunRetention(core, policy, NOW);
    expect(out.archived).toEqual(['r-archive']);
    expect(out.deleted).toEqual(['r-delete']);
    expect(out.kept).toBe(1); // r-fresh only: the active run is outside the pass
    expect(core.store.get<any>('runs', 'r-archive').archived).toBe(true);
    expect(core.store.get<any>('runs', 'r-delete')).toBeUndefined();
    expect(core.store.get<any>('runs', 'r-active').status).toBe('running');
    expect(core.store.get<any>('runs', 'r-active').archived).toBeUndefined();
    const off = applyWorkflowRunRetention(core, { ...policy, kinds: ['side_threads'] }, NOW);
    expect(off).toEqual({ archived: [], deleted: [], kept: 0 });
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
