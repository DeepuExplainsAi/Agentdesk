import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Agent Wait Registry" (AUD-03-033), routine clause: the nullable routine id is a foreign key
// to Agent Routines, set null on delete. SQLite cannot add a foreign key in place, so migration 28 rebuilds
// agent_waits and keeps its rows.

const insertWait = (store: Store, id: string, routine: string | null) =>
  store.db
    .prepare(
      'INSERT INTO agent_waits(wait_id, agent_id, request_delivery_id, request_text, wakeup_note, routine_id, created_at, woken_at, wake_delivery_id) VALUES (?,?,?,?,?,?,?,?,?)',
    )
    .run(id, 'a1', 'del-' + id, 'please wait', 'wake me', routine, '2026-01-01T00:00:00Z', null, null);
const seedAgentAndRoutine = (store: Store) => {
  store.db
    .prepare('INSERT INTO agents_projection(agent_id, primary_thread_id, active_model_id, updated_at, sort_order, config_json, last_event_sequence) VALUES (?,?,?,?,?,?,?)')
    .run('a1', null, 'model-1', null, 0, '{}', 0);
  store.db
    .prepare('INSERT INTO agent_routines(routine_id, owner_agent_id, routine_name, instruction_text, active, timezone, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('r1', 'a1', 'Daily', 'Summarise', 1, 'UTC', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);
};

it('a wait cannot name a routine that does not exist', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-fk-'));
  const store = new Store(dir);
  try {
    seedAgentAndRoutine(store);
    insertWait(store, 'w0', null);
    expect(() => insertWait(store, 'w1', 'missing-routine')).toThrow();
    insertWait(store, 'w2', 'r1');
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_waits').get() as { n: number };
    expect(n.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deleting the routine sets the wait routine id to null and keeps the wait', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-fk-null-'));
  const store = new Store(dir);
  try {
    seedAgentAndRoutine(store);
    insertWait(store, 'w2', 'r1');
    store.db.prepare("DELETE FROM agent_routines WHERE routine_id = 'r1'").run();
    const row = store.db.prepare("SELECT wait_id, routine_id FROM agent_waits WHERE wait_id = 'w2'").get() as { wait_id: string; routine_id: string | null };
    expect(row).toEqual({ wait_id: 'w2', routine_id: null });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the rebuilt table keeps the wait key, the agent and sparse routine indexes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-fk-idx-'));
  const store = new Store(dir);
  try {
    const fks = store.db.prepare("PRAGMA foreign_key_list('agent_waits')").all() as Array<{ table: string; on_delete: string }>;
    expect(fks).toEqual([expect.objectContaining({ table: 'agent_routines', on_delete: 'SET NULL' })]);
    const idx = store.db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='agent_waits'").all().map((r: any) => r.name);
    expect(idx).toEqual(expect.arrayContaining(['agent_waits_agent', 'agent_waits_routine']));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database keeps its existing waits when migration 28 rebuilds the table', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-fk-old-'));
  let store = new Store(dir);
  seedAgentAndRoutine(store);
  insertWait(store, 'w-old', null);
  // Restore the version 27 shape: agent_waits without the routine foreign key.
  store.db.exec(
    'DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 29; CREATE TABLE agent_waits_copy AS SELECT * FROM agent_waits; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP TABLE agent_waits; CREATE TABLE agent_waits(wait_id TEXT PRIMARY KEY CHECK(length(wait_id)>0),agent_id TEXT NOT NULL,request_delivery_id TEXT NOT NULL,request_text TEXT NOT NULL,wakeup_note TEXT NOT NULL,routine_id TEXT,created_at TEXT NOT NULL,woken_at TEXT,wake_delivery_id TEXT); CREATE INDEX agent_waits_agent ON agent_waits(agent_id); CREATE INDEX agent_waits_routine ON agent_waits(routine_id) WHERE routine_id IS NOT NULL; INSERT INTO agent_waits SELECT * FROM agent_waits_copy; DROP TABLE agent_waits_copy; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 28;',
  );
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=28').get()).toBeDefined();
    const kept = store.db.prepare("SELECT wait_id FROM agent_waits WHERE wait_id = 'w-old'").get();
    expect(kept).toBeDefined();
    expect(store.db.prepare("PRAGMA foreign_key_list('agent_waits')").all().length).toBe(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
