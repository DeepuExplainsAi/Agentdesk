import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { PreferenceFile } from '../server/preference-files';
import { RetentionScheduler } from '../server/data-retention';

// 0.96.7 delta (DLT-FEAT-05): the daily batched pass. First pass 5 minutes after start, then every 24 hours.
// The policy comes from the data-retention preference file; the last pass time is kept in the progress file.
const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

it('runs the first pass 5 minutes after start, then once every 24 hours, and only when enabled', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-retention-sched-'));
  const core = new Core(new Store(dir));
  try {
    new PreferenceFile(dir, 'data-retention').write({ enabled: true, kinds: ['side_threads'], archiveDays: 14, deleteDays: 30, deleteFiles: false });
    const start = Date.UTC(2026, 11, 3, 9, 0, 0);
    const scheduler = new RetentionScheduler(core, dir, start);
    expect(scheduler.tick(start + 4 * MIN)).toBeNull();
    const first = scheduler.tick(start + 5 * MIN);
    expect(first).not.toBeNull();
    expect(new PreferenceFile(dir, 'data-retention-progress').read().lastPassAt).toBe(start + 5 * MIN);
    expect(scheduler.tick(start + 5 * MIN + 23 * 60 * MIN)).toBeNull();
    expect(scheduler.tick(start + 5 * MIN + DAY)).not.toBeNull();
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a disabled policy records no pass', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-retention-off-'));
  const core = new Core(new Store(dir));
  try {
    const start = Date.UTC(2026, 11, 3);
    const scheduler = new RetentionScheduler(core, dir, start);
    expect(scheduler.tick(start + 10 * MIN)).toBeNull();
    expect(new PreferenceFile(dir, 'data-retention-progress').read().lastPassAt).toBeUndefined();
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
