import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Provider History Imports (3 Tables)" (AUD-03-028).
// Import jobs: session id key, unique (provider, external id), thread FK cascade, sync bookmark JSON,
// import state (pending, active, complete, failed), timestamps.
// Staging items: (session, turn, item key), item index, validated item JSON, imported flag 0/1.
// Staging turns: (session, turn), turn status, started epoch, complete flag 0/1, imported flag 0/1.
// Partial pending indexes keep resumable, duplicate-free ingestion.
const job = (store: Store, session: string, provider: string, externalId: string, threadId: string | null, state = 'pending') =>
  store.db
    .prepare(
      'INSERT INTO provider_history_import_jobs(session_id, provider, external_id, thread_id, sync_bookmark_json, import_state, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
    )
    .run(session, provider, externalId, threadId, null, state, 1, 1);

it('migration 21 creates the three import tables and the partial pending indexes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-import-'));
  const store = new Store(dir);
  try {
    const tables = store.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('provider_history_import_jobs','provider_history_staging_items','provider_history_staging_turns')")
      .all()
      .map((r: any) => r.name);
    expect(tables.sort()).toEqual(['provider_history_import_jobs', 'provider_history_staging_items', 'provider_history_staging_turns']);
    const idx = store.db.prepare("SELECT name, sql FROM sqlite_master WHERE type='index' AND sql LIKE '%WHERE%' AND name LIKE 'provider_history_%'").all() as Array<{ name: string; sql: string }>;
    expect(idx.map((i) => i.name).sort()).toEqual(['provider_history_items_pending', 'provider_history_jobs_pending', 'provider_history_turns_pending']);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=21').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an import job is unique per provider and external id, and its state is one of the four values', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-import-jobs-'));
  const store = new Store(dir);
  try {
    job(store, 's1', 'codex', 'ext-1', null);
    expect(() => job(store, 's2', 'codex', 'ext-1', null)).toThrow();
    expect(() => job(store, 's3', 'codex', 'ext-2', null, 'paused')).toThrow();
    job(store, 's4', 'other', 'ext-1', null, 'active');
    expect(() => job(store, 's1', 'other', 'ext-9', null)).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deleting a thread cascades to its import job', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-import-cascade-'));
  const store = new Store(dir);
  try {
    store.put('threads', { id: 'th1', agentId: 'a1', name: 'T', archived: false, createdAt: 1 } as any);
    job(store, 's1', 'codex', 'ext-1', 'th1');
    store.remove('threads', 'th1');
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM provider_history_import_jobs').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('staging items keep one row per session, turn and item key, and imported flag is 0 or 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-import-items-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(
      'INSERT INTO provider_history_staging_items(session_id, turn_id, item_key, item_index, item_json, imported) VALUES (?,?,?,?,?,?)',
    );
    insert.run('s1', 't1', 'k1', 0, '{"type":"text"}', 0);
    expect(() => insert.run('s1', 't1', 'k1', 1, '{}', 0)).toThrow();
    expect(() => insert.run('s1', 't1', 'k2', 1, 'not json', 0)).toThrow();
    expect(() => insert.run('s1', 't1', 'k3', 1, '{}', 2)).toThrow();
    insert.run('s1', 't1', 'k4', 1, '{}', 1);
    const pending = store.db.prepare('SELECT item_key FROM provider_history_staging_items WHERE imported = 0').all().map((r: any) => r.item_key);
    expect(pending).toEqual(['k1']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('staging turns keep one row per session and turn, with status, epoch and 0/1 flags', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-import-turns-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(
      'INSERT INTO provider_history_staging_turns(session_id, turn_id, turn_status, started_epoch, complete, imported) VALUES (?,?,?,?,?,?)',
    );
    insert.run('s1', 't1', 'completed', 1700000000, 1, 0);
    expect(() => insert.run('s1', 't1', 'completed', 1700000000, 1, 0)).toThrow();
    expect(() => insert.run('s1', 't2', 'completed', -1, 1, 0)).toThrow();
    expect(() => insert.run('s1', 't3', 'completed', 1700000000, 3, 0)).toThrow();
    expect(() => insert.run('s1', 't4', 'completed', 1700000000, 1, 5)).toThrow();
    insert.run('s1', 't5', 'running', 1700000001, 0, 0);
    const pending = store.db.prepare('SELECT turn_id FROM provider_history_staging_turns WHERE imported = 0 ORDER BY turn_id').all().map((r: any) => r.turn_id);
    expect(pending).toEqual(['t1', 't5']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains the import tables on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-import-old-'));
  let store = new Store(dir);
  store.db.exec(
    'DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS mailbox_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=22; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 21;',
  );
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='provider_history_import_jobs'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=21').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
