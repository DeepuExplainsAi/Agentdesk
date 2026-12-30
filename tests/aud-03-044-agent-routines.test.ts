import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Agent Routines and Channel Routines (2 Tables)" (AUD-03-044), agent table only.
// Routine id key; owner agent id (cascading foreign key to agents_projection); name; instruction text; active
// flag 0/1; timezone; rate-limit policy (wait or skip, default wait); missed-run policy (skip or run-once,
// default skip); execution place (chat or dedicated thread, default chat); nullable pre-run check script;
// timestamps; last event sequence. Indexed by owner.
// The channel routine table needs a channel table, which has no spec row yet, so it is not built here.
const agent = (store: Store, id: string) =>
  store.db
    .prepare('INSERT INTO agents_projection(agent_id, primary_thread_id, active_model_id, updated_at, sort_order, config_json, last_event_sequence) VALUES (?,?,?,?,?,?,?)')
    .run(id, null, 'model-1', null, 0, '{}', 0);
const routine = (store: Store, id: string, owner: string, extra: Record<string, unknown> = {}) => {
  const v = { active: 1, timezone: 'Asia/Kolkata', rate: 'wait', missed: 'skip', place: 'chat', script: null, ...extra };
  return store.db
    .prepare(
      'INSERT INTO agent_routines(routine_id, owner_agent_id, routine_name, instruction_text, active, timezone, rate_limit_policy, missed_run_policy, execution_place, pre_run_check_script, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .run(id, owner, 'Daily', 'Summarise', v.active, v.timezone, v.rate, v.missed, v.place, v.script, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);
};

it('migration 27 creates agent_routines keyed by routine id, indexed by owner', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-routines-'));
  const store = new Store(dir);
  try {
    const cols = store.db.prepare("PRAGMA table_info('agent_routines')").all() as Array<{ name: string; pk: number }>;
    expect(cols.find((c) => c.pk === 1)?.name).toBe('routine_id');
    expect(cols.map((c) => c.name)).toEqual(expect.arrayContaining(['owner_agent_id', 'routine_name', 'instruction_text', 'active', 'timezone', 'rate_limit_policy', 'missed_run_policy', 'execution_place', 'pre_run_check_script', 'last_event_sequence']));
    const idx = store.db.prepare("PRAGMA index_list('agent_routines')").all().map((r: any) => r.name as string);
    expect(idx).toEqual(expect.arrayContaining(['agent_routines_owner']));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=27').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('stores a routine with the spec defaults, and refuses an unknown owner', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-routines-defaults-'));
  const store = new Store(dir);
  try {
    agent(store, 'a1');
    expect(() => routine(store, 'r0', 'missing-agent')).toThrow();
    store.db
      .prepare('INSERT INTO agent_routines(routine_id, owner_agent_id, routine_name, instruction_text, active, timezone, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)')
      .run('r1', 'a1', 'Daily', 'Summarise', 1, 'UTC', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);
    const row = store.db.prepare("SELECT rate_limit_policy, missed_run_policy, execution_place FROM agent_routines WHERE routine_id = 'r1'").get() as Record<string, string>;
    expect(row).toEqual({ rate_limit_policy: 'wait', missed_run_policy: 'skip', execution_place: 'chat' });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses values outside the policy sets and an active flag other than 0 or 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-routines-check-'));
  const store = new Store(dir);
  try {
    agent(store, 'a1');
    routine(store, 'r1', 'a1');
    expect(() => routine(store, 'r2', 'a1', { rate: 'retry' })).toThrow();
    expect(() => routine(store, 'r3', 'a1', { missed: 'catch-up' })).toThrow();
    expect(() => routine(store, 'r4', 'a1', { place: 'sidebar' })).toThrow();
    expect(() => routine(store, 'r5', 'a1', { active: 2 })).toThrow();
    routine(store, 'r6', 'a1', { rate: 'skip', missed: 'run_once', place: 'dedicated_thread', script: 'check.sh', active: 0 });
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_routines').get() as { n: number };
    expect(n.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deleting the owning agent cascades to its routines', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-routines-cascade-'));
  const store = new Store(dir);
  try {
    agent(store, 'a1');
    routine(store, 'r1', 'a1');
    store.db.prepare("DELETE FROM agents_projection WHERE agent_id = 'a1'").run();
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_routines').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains agent_routines on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-agent-routines-old-'));
  let store = new Store(dir);
  store.db.exec('DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; CREATE TABLE agent_waits(wait_id TEXT PRIMARY KEY CHECK(length(wait_id)>0),agent_id TEXT NOT NULL,request_delivery_id TEXT NOT NULL,request_text TEXT NOT NULL,wakeup_note TEXT NOT NULL,routine_id TEXT,created_at TEXT NOT NULL,woken_at TEXT,wake_delivery_id TEXT); CREATE INDEX agent_waits_agent ON agent_waits(agent_id); CREATE INDEX agent_waits_routine ON agent_waits(routine_id) WHERE routine_id IS NOT NULL; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 27;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='agent_routines'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=27').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
