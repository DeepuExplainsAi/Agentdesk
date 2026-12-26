import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 section 1 rows "Deleted Thread Messages" (AUD-03-020) and "Pinned Thread Messages" (AUD-03-021).
// Migration 7 adds both tables: thread-keyed, cascading from the thread projection.
const thread = (id: string) => ({ id, agentId: 'a1', name: 'T', archived: false, createdAt: 1 }) as any;

it('migration 7 creates the tombstone and pinned-message tables', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-thread-msg-tables-'));
  const store = new Store(dir);
  try {
    const names = store.db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('thread_message_tombstones','thread_pinned_messages') ORDER BY name")
      .all()
      .map((r: any) => r.name);
    expect(names).toEqual(['thread_message_tombstones', 'thread_pinned_messages']);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=7').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a tombstone is unique per thread and message, is refused for an unknown thread, and cascades with the thread', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-tombstone-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    const insert = store.db.prepare(
      'INSERT INTO thread_message_tombstones(thread_id, message_id, deleted_at) VALUES (?,?,?)',
    );
    insert.run('t1', 'm1', '2026-01-01T00:00:00Z');
    expect(() => insert.run('t1', 'm1', '2026-01-02T00:00:00Z')).toThrow();
    expect(() => insert.run('nope', 'm1', '2026-01-01T00:00:00Z')).toThrow();
    expect(() => insert.run('t1', '', '2026-01-01T00:00:00Z')).toThrow();
    store.remove('threads', 't1');
    const left = store.db.prepare('SELECT COUNT(*) AS n FROM thread_message_tombstones').get() as { n: number };
    expect(left.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a person pin needs no name; an agent pin needs an identifier and no display name; other kinds are refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-pins-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    const pin = store.db.prepare(
      'INSERT INTO thread_pinned_messages(thread_id, message_id, pinned_at, pinned_by_kind, pinned_by_id, pinned_by_name) VALUES (?,?,?,?,?,?)',
    );
    pin.run('t1', 'm1', '2026-01-01T00:00:00Z', 'person', 'u1', 'Ada');
    pin.run('t1', 'm2', '2026-01-01T00:00:00Z', 'agent', 'a1', null);
    expect(() => pin.run('t1', 'm3', '2026-01-01T00:00:00Z', 'agent', 'a1', 'Bot')).toThrow();
    expect(() => pin.run('t1', 'm4', '2026-01-01T00:00:00Z', 'agent', null, null)).toThrow();
    expect(() => pin.run('t1', 'm5', '2026-01-01T00:00:00Z', 'robot', 'x', null)).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database without the two tables gains them on open and keeps its threads', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-thread-msg-old-'));
  let store = new Store(dir);
  store.put('threads', thread('t-old'));
  // Rewind to the version 6 layout: no tombstones, no pins, no version 7 row.
  store.db.exec(`
    DROP TABLE IF EXISTS thread_message_tombstones;
    DROP TABLE IF EXISTS thread_pinned_messages;
    DROP TABLE IF EXISTS orchestration_events; DROP TABLE IF EXISTS command_receipts; DROP TABLE IF EXISTS thread_read_bookmarks; DROP TRIGGER IF EXISTS thread_messages_search_insert; DROP TRIGGER IF EXISTS thread_messages_search_update; DROP TRIGGER IF EXISTS thread_messages_search_delete; DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS mailbox_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=22; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=21; DROP TABLE IF EXISTS thread_message_search; DROP TABLE IF EXISTS thread_message_search_map; DROP TABLE IF EXISTS thread_message_search_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=20; DROP TABLE IF EXISTS thread_file_touches; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=19; DROP TABLE IF EXISTS thread_read_baselines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=18; DROP TABLE IF EXISTS thread_event_compactions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=17; DROP TABLE IF EXISTS thread_summaries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=16; DROP TABLE IF EXISTS thread_activities; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=15; DROP TABLE IF EXISTS agents_projection; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=14; DROP TABLE IF EXISTS turn_executions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=13; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=12; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 11; 
    DROP TABLE IF EXISTS thread_metadata;
    DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 10;
    DROP TABLE IF EXISTS thread_messages;
    DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 9;
    DROP TABLE IF EXISTS provider_sessions;
    DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 8;
    DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 7;
  `);
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='thread_pinned_messages'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=7').get()).toBeDefined();
    expect(store.db.prepare("SELECT thread_id FROM thread_projection WHERE thread_id='t-old'").get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
