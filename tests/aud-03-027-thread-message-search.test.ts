import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Thread Message Search Index (3 Structures)" (AUD-03-027): a contentless trigram full-text
// table with deletion support, a rowid mapping table (thread and message pair), a search state singleton,
// and three triggers on thread messages that keep the indexed text in step across insert, update and delete.
const thread = (id: string) => ({ id, agentId: 'a1', name: 'T', archived: false, createdAt: 1 }) as any;
const insertMsg = (store: Store, threadId: string, messageId: string, text: string) =>
  store.db
    .prepare(
      'INSERT INTO thread_messages(thread_id, message_id, turn_id, author_role, delivery_status, item_type, created_at, ordinal_position, content_json, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?,?)',
    )
    .run(threadId, messageId, null, 'person', 'delivered', null, '2026-01-01T00:00:00Z', 1, JSON.stringify({ text }), 0);
const found = (store: Store, query: string) =>
  store.db
    .prepare(
      'SELECT map.thread_id AS t, map.message_id AS m FROM thread_message_search JOIN thread_message_search_map AS map ON map.search_row_id = thread_message_search.rowid WHERE thread_message_search MATCH ? ORDER BY map.thread_id, map.message_id',
    )
    .all(query)
    .map((r: any) => `${r.t}/${r.m}`);

it('migration 20 creates the three search structures and the three triggers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-msg-search-'));
  const store = new Store(dir);
  try {
    const names = store.db.prepare("SELECT name FROM sqlite_master WHERE name IN ('thread_message_search','thread_message_search_map','thread_message_search_state')").all().map((r: any) => r.name);
    expect(names).toEqual(expect.arrayContaining(['thread_message_search', 'thread_message_search_map', 'thread_message_search_state']));
    const trg = store.db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name='thread_messages' ORDER BY name").all().map((r: any) => r.name);
    expect(trg).toEqual(expect.arrayContaining(['thread_messages_search_delete', 'thread_messages_search_insert', 'thread_messages_search_update']));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=20').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a new message is findable by its text, and the state singleton starts not backfilled', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-msg-search-find-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    insertMsg(store, 't1', 'm1', 'the quick brown fox');
    expect(found(store, 'brown')).toEqual(['t1/m1']);
    const state = store.db.prepare('SELECT id, backfill_complete, last_backfilled_rowid FROM thread_message_search_state').all();
    expect(state).toEqual([{ id: 1, backfill_complete: 0, last_backfilled_rowid: 0 }]);
    expect(() => store.db.prepare('INSERT INTO thread_message_search_state(id, backfill_complete, last_backfilled_rowid) VALUES (2, 0, 0)').run()).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an update replaces the indexed text, and a delete removes the row from the index and the map', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-msg-search-sync-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    insertMsg(store, 't1', 'm1', 'original sentence');
    store.db.prepare("UPDATE thread_messages SET content_json = ? WHERE message_id = 'm1'").run(JSON.stringify({ text: 'replacement words' }));
    expect(found(store, 'original')).toEqual([]);
    expect(found(store, 'replacement')).toEqual(['t1/m1']);
    store.db.prepare("DELETE FROM thread_messages WHERE message_id = 'm1'").run();
    expect(found(store, 'replacement')).toEqual([]);
    const map = store.db.prepare('SELECT COUNT(*) AS n FROM thread_message_search_map').get() as { n: number };
    expect(map.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deleting a thread removes its messages from the search index too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-msg-search-cascade-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    store.put('threads', thread('t2'));
    insertMsg(store, 't1', 'm1', 'alpha beta');
    insertMsg(store, 't2', 'm1', 'alpha gamma');
    store.remove('threads', 't1');
    expect(found(store, 'alpha')).toEqual(['t2/m1']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains the search structures on open; existing messages wait for backfill', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-msg-search-old-'));
  let store = new Store(dir);
  store.put('threads', thread('t-old'));
  store.db.exec(
    'DROP TRIGGER IF EXISTS thread_messages_search_insert; DROP TRIGGER IF EXISTS thread_messages_search_update; DROP TRIGGER IF EXISTS thread_messages_search_delete; DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS mailbox_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=22; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=21; DROP TABLE IF EXISTS thread_message_search; DROP TABLE IF EXISTS thread_message_search_map; DROP TABLE IF EXISTS thread_message_search_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 20;',
  );
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='thread_message_search'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=20').get()).toBeDefined();
    const state = store.db.prepare('SELECT backfill_complete FROM thread_message_search_state').get() as { backfill_complete: number };
    expect(state.backfill_complete).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
