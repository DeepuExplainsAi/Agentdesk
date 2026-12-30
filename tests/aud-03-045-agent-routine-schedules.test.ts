import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Routine Schedule Triggers (Agent & Channel, 2 Tables)" (AUD-03-045), agent table only.
// Trigger id is the text key; routine id is unique and a cascading foreign key to agent routines; schedule JSON
// is validated and carries the frequency; next scheduled run timestamp is sorted for the central routine timer;
// timestamps; sequence. The channel schedule table waits on the channel table, which is not built.

const agent = (store: Store) =>
  store.db
    .prepare('INSERT INTO agents_projection(agent_id, primary_thread_id, active_model_id, updated_at, sort_order, config_json, last_event_sequence) VALUES (?,?,?,?,?,?,?)')
    .run('a1', null, 'model-1', null, 0, '{}', 0);
const routine = (store: Store, id: string) =>
  store.db
    .prepare('INSERT INTO agent_routines(routine_id, owner_agent_id, routine_name, instruction_text, active, timezone, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id, 'a1', 'Daily', 'Summarise', 1, 'UTC', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);
const schedule = (store: Store, triggerId: string, routineId: string, json: string, next = '2026-01-02T09:00:00Z') =>
  store.db
    .prepare('INSERT INTO agent_routine_schedules(trigger_id, routine_id, schedule_json, next_run_at, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?)')
    .run(triggerId, routineId, json, next, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);

it('migration 32 creates agent_routine_schedules with the trigger key and the sorted next-run index', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-schedules-'));
  const store = new Store(dir);
  try {
    const pk = (store.db.prepare("PRAGMA table_info('agent_routine_schedules')").all() as Array<{ name: string; pk: number }>).find((c) => c.pk === 1);
    expect(pk?.name).toBe('trigger_id');
    const idx = store.db.prepare("PRAGMA index_info('agent_routine_schedules_next')").all() as Array<{ name: string }>;
    expect(idx.map((c) => c.name)).toEqual(['next_run_at']);
    const unique = store.db.prepare("PRAGMA index_list('agent_routine_schedules')").all() as Array<{ unique: number; origin: string }>;
    expect(unique.some((i) => i.unique === 1)).toBe(true);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=32').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('one schedule per routine, and the schedule JSON must be valid and carry a frequency', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-schedules-unique-'));
  const store = new Store(dir);
  try {
    agent(store);
    routine(store, 'r1');
    routine(store, 'r2');
    schedule(store, 't1', 'r1', '{"frequency":"daily","time":"09:00"}');
    expect(() => schedule(store, 't2', 'r1', '{"frequency":"weekly"}')).toThrow();
    expect(() => schedule(store, 't3', 'r2', 'not json')).toThrow();
    expect(() => schedule(store, 't4', 'r2', '{"time":"09:00"}')).toThrow();
    schedule(store, 't5', 'r2', '{"frequency":"interval","interval":15}');
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_routine_schedules').get() as { n: number };
    expect(n.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the schedule must name an existing routine, and deleting the routine removes its schedule', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-schedules-fk-'));
  const store = new Store(dir);
  try {
    agent(store);
    routine(store, 'r1');
    expect(() => schedule(store, 't0', 'missing', '{"frequency":"daily"}')).toThrow();
    schedule(store, 't1', 'r1', '{"frequency":"daily"}');
    store.db.prepare("DELETE FROM agent_routines WHERE routine_id = 'r1'").run();
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_routine_schedules').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the next run query is answered from the sorted index', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-schedules-plan-'));
  const store = new Store(dir);
  try {
    agent(store);
    routine(store, 'r1');
    routine(store, 'r2');
    schedule(store, 't1', 'r1', '{"frequency":"daily"}', '2026-01-02T09:00:00Z');
    schedule(store, 't2', 'r2', '{"frequency":"daily"}', '2026-01-01T09:00:00Z');
    const plan = store.db.prepare('EXPLAIN QUERY PLAN SELECT trigger_id FROM agent_routine_schedules ORDER BY next_run_at LIMIT 1').all() as Array<{ detail: string }>;
    expect(plan.map((p) => p.detail).join(' ')).toMatch(/agent_routine_schedules_next/);
    const first = store.db.prepare('SELECT trigger_id FROM agent_routine_schedules ORDER BY next_run_at LIMIT 1').get() as { trigger_id: string };
    expect(first.trigger_id).toBe('t2');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains agent_routine_schedules on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-schedules-old-'));
  let store = new Store(dir);
  store.db.exec('DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 32;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='agent_routine_schedules'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=32').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
