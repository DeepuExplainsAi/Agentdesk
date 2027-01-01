import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Agent Wait Registry" (AUD-03-033): wait id is the text key; agent id; request delivery id;
// request text; wakeup note; nullable routine id (foreign key to Agent Routines, set null on delete); created
// timestamp; nullable woken timestamp; nullable wake delivery id. Indexed by agent id and a sparse partial
// index on non-null routine id.
// The Agent Routines table is a separate spec row not yet built, so routine_id carries no foreign key here.
const wait = (store: Store, id: string, agent: string, routine: string | null = null) =>
  store.db
    .prepare(
      'INSERT INTO agent_waits(wait_id, agent_id, request_delivery_id, request_text, wakeup_note, routine_id, created_at, woken_at, wake_delivery_id) VALUES (?,?,?,?,?,?,?,?,?)',
    )
    .run(id, agent, 'del-' + id, 'please wait', 'wake me', routine, '2026-01-01T00:00:00Z', null, null);

it('migration 26 creates agent_waits keyed by wait id, with the agent and sparse routine indexes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-'));
  const store = new Store(dir);
  try {
    const cols = store.db.prepare("PRAGMA table_info('agent_waits')").all() as Array<{ name: string; pk: number; notnull: number }>;
    expect(cols.map((c) => c.name).sort()).toEqual(
      ['agent_id', 'created_at', 'request_delivery_id', 'request_text', 'routine_id', 'wait_id', 'wake_delivery_id', 'wakeup_note', 'woken_at'].sort(),
    );
    expect(cols.find((c) => c.pk === 1)?.name).toBe('wait_id');
    expect(cols.find((c) => c.name === 'woken_at')?.notnull).toBe(0);
    expect(cols.find((c) => c.name === 'wake_delivery_id')?.notnull).toBe(0);
    const idx = store.db.prepare("SELECT name, sql FROM sqlite_master WHERE type='index' AND tbl_name='agent_waits'").all() as Array<{ name: string; sql: string | null }>;
    expect(idx.map((i) => i.name)).toEqual(expect.arrayContaining(['agent_waits_agent', 'agent_waits_routine']));
    expect(idx.find((i) => i.name === 'agent_waits_routine')?.sql).toMatch(/WHERE\s+routine_id\s+IS\s+NOT\s+NULL/i);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=26').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('stores a wait with and without a routine, and refuses a duplicate wait id', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-rows-'));
  const store = new Store(dir);
  try {
    store.db.prepare('INSERT INTO agents_projection(agent_id, primary_thread_id, active_model_id, updated_at, sort_order, config_json, last_event_sequence) VALUES (?,?,?,?,?,?,?)').run('a1', null, 'model-1', null, 0, '{}', 0);
    store.db.prepare('INSERT INTO agent_routines(routine_id, owner_agent_id, routine_name, instruction_text, active, timezone, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)').run('r-9', 'a1', 'Daily', 'Summarise', 1, 'UTC', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);
    wait(store, 'w1', 'a1');
    wait(store, 'w2', 'a1', 'r-9');
    expect(() => wait(store, 'w1', 'a2')).toThrow();
    const withRoutine = store.db.prepare('SELECT wait_id FROM agent_waits WHERE routine_id IS NOT NULL').all().map((r: any) => r.wait_id);
    expect(withRoutine).toEqual(['w2']);
    const byAgent = store.db.prepare("SELECT COUNT(*) AS n FROM agent_waits WHERE agent_id = 'a1'").get() as { n: number };
    expect(byAgent.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains agent_waits on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-wait-old-'));
  let store = new Store(dir);
  store.db.exec('DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 26;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='agent_waits'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=26').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
