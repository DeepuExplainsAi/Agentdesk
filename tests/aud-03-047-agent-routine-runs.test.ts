import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Routine Runs History (Agent & Channel, 2 Tables)" (AUD-03-047), agent table only.
// Run id is the text key; routine id (cascading foreign key); owner id; trigger id; run kind (scheduled or manual);
// scheduled timestamp; routine name and instruction snapshot; correlation id (delivery id, uniquely indexed);
// run source (nullable: test, script or webhook); status (queued, running, needs attention, succeeded, failed,
// interrupted, cancelled); error text; timestamps. Unique on (trigger id, scheduled time).
// The channel run table waits on the channel table, which is not built.

const agentAndRoutine = (store: Store) => {
  store.db
    .prepare('INSERT INTO agents_projection(agent_id, primary_thread_id, active_model_id, updated_at, sort_order, config_json, last_event_sequence) VALUES (?,?,?,?,?,?,?)')
    .run('a1', null, 'model-1', null, 0, '{}', 0);
  store.db
    .prepare('INSERT INTO agent_routines(routine_id, owner_agent_id, routine_name, instruction_text, active, timezone, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('r1', 'a1', 'Daily', 'Summarise', 1, 'UTC', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);
};
const run = (
  store: Store,
  id: string,
  opts: { trigger?: string; scheduled?: string; kind?: string; correlation?: string | null; source?: string | null; status?: string; routine?: string } = {},
) =>
  store.db
    .prepare(
      'INSERT INTO agent_routine_runs(run_id, routine_id, owner_id, trigger_id, run_kind, scheduled_at, routine_name, instruction_snapshot, correlation_id, run_source, status, error_text, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .run(
      id,
      opts.routine ?? 'r1',
      'a1',
      opts.trigger ?? 't1',
      opts.kind ?? 'scheduled',
      opts.scheduled ?? '2026-01-02T09:00:00Z',
      'Daily',
      'Summarise',
      opts.correlation === undefined ? 'del-' + id : opts.correlation,
      opts.source === undefined ? null : opts.source,
      opts.status ?? 'queued',
      null,
      '2026-01-02T09:00:00Z',
      '2026-01-02T09:00:00Z',
    );

it('migration 33 creates agent_routine_runs with the unique trigger and time key and the open-status index', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-runs-'));
  const store = new Store(dir);
  try {
    const pk = (store.db.prepare("PRAGMA table_info('agent_routine_runs')").all() as Array<{ name: string; pk: number }>).find((c) => c.pk === 1);
    expect(pk?.name).toBe('run_id');
    const idx = store.db.prepare("PRAGMA index_list('agent_routine_runs')").all() as Array<{ name: string; unique: number }>;
    expect(idx.filter((i) => i.unique === 1).length).toBeGreaterThanOrEqual(2);
    const names = idx.map((i) => i.name);
    expect(names).toEqual(expect.arrayContaining(['agent_routine_runs_routine_time', 'agent_routine_runs_open']));
    const open = store.db.prepare("SELECT sql FROM sqlite_master WHERE name='agent_routine_runs_open'").get() as { sql: string };
    expect(open.sql).toMatch(/WHERE\s+status\s+IN/i);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=33').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('one run per trigger and scheduled time, and one run per correlation id', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-runs-unique-'));
  const store = new Store(dir);
  try {
    agentAndRoutine(store);
    run(store, 'x1', { correlation: 'c1' });
    expect(() => run(store, 'x2', { correlation: 'c2' })).toThrow();
    expect(() => run(store, 'x6', { trigger: 't9', correlation: 'c1' })).toThrow();
    run(store, 'x3', { scheduled: '2026-01-03T09:00:00Z', correlation: 'c5' });
    run(store, 'x4', { trigger: 't2', scheduled: '2026-01-03T09:00:00Z', correlation: 'c3' });
    expect(() => run(store, 'x5', { trigger: 't2', scheduled: '2026-01-03T09:00:00Z', correlation: 'c4' })).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('run kind, run source and status take only the spec values; source may be empty', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-runs-enum-'));
  const store = new Store(dir);
  try {
    agentAndRoutine(store);
    expect(() => run(store, 'x1', { kind: 'hourly' })).toThrow();
    expect(() => run(store, 'x2', { source: 'email' })).toThrow();
    expect(() => run(store, 'x3', { status: 'paused' })).toThrow();
    run(store, 'x4', { status: 'interrupted', source: 'webhook', kind: 'manual', trigger: 't2' });
    run(store, 'x5', { status: 'needs_attention', source: null, trigger: 't3' });
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_routine_runs').get() as { n: number };
    expect(n.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a run must belong to an existing routine, and deleting the routine removes its runs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-runs-fk-'));
  const store = new Store(dir);
  try {
    agentAndRoutine(store);
    expect(() => run(store, 'x1', { routine: 'missing' })).toThrow();
    run(store, 'x2');
    store.db.prepare("DELETE FROM agent_routines WHERE routine_id = 'r1'").run();
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_routine_runs').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('open runs are found through the open-status index', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-runs-open-'));
  const store = new Store(dir);
  try {
    agentAndRoutine(store);
    run(store, 'x1', { status: 'running', trigger: 't1' });
    run(store, 'x2', { status: 'succeeded', trigger: 't2' });
    run(store, 'x3', { status: 'needs_attention', trigger: 't3' });
    const plan = store.db.prepare("EXPLAIN QUERY PLAN SELECT run_id FROM agent_routine_runs WHERE status IN ('queued','running','needs_attention')").all() as Array<{ detail: string }>;
    expect(plan.map((p) => p.detail).join(' ')).toMatch(/agent_routine_runs_open/);
    const open = store.db.prepare("SELECT run_id FROM agent_routine_runs WHERE status IN ('queued','running','needs_attention') ORDER BY run_id").all().map((r: any) => r.run_id);
    expect(open).toEqual(['x1', 'x3']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains agent_routine_runs on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-runs-old-'));
  let store = new Store(dir);
  store.db.exec('DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 33;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='agent_routine_runs'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=33').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
