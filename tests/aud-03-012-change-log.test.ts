import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store, HIGHEST_SUPPORTED_MIGRATION } from '../server/db';

// Spec file 03 row 12 (AUD-03-012): incremental sync change log, written by insert, update and delete triggers on the
// messages table (thread and channel messages share it).
const log = (store: Store) =>
  store.db.prepare('SELECT seq, entity, entity_id AS id, op FROM change_log ORDER BY seq').all() as any[];

it('the migration is supported and is version 6', () => {
  expect(HIGHEST_SUPPORTED_MIGRATION).toBe(34);
});

it('each message insert, update and delete appends one ordered change row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-change-log-'));
  const store = new Store(dir);
  try {
    store.db.prepare('INSERT INTO messages(id,conversation_id,created_at,data) VALUES(?,?,?,?)').run('m1', 'c1', 1, '{}');
    store.db.prepare("UPDATE messages SET data='{\"x\":1}' WHERE id=?").run('m1');
    store.db.prepare('DELETE FROM messages WHERE id=?').run('m1');
    expect(log(store).map((r) => [r.entity, r.id, r.op])).toEqual([
      ['message', 'm1', 'insert'],
      ['message', 'm1', 'update'],
      ['message', 'm1', 'delete'],
    ]);
    const seqs = log(store).map((r) => r.seq);
    expect(seqs[0]).toBeLessThan(seqs[1]);
    expect(seqs[1]).toBeLessThan(seqs[2]);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database without the change log is migrated on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-change-log-old-'));
  let store = new Store(dir);
  store.db.exec(`
    DROP TRIGGER IF EXISTS message_change_insert;
    DROP TRIGGER IF EXISTS message_change_update;
    DROP TRIGGER IF EXISTS message_change_delete;
    DROP TABLE IF EXISTS change_log;
    DROP TABLE IF EXISTS thread_message_tombstones; DROP TABLE IF EXISTS thread_pinned_messages; DROP TABLE IF EXISTS provider_sessions; DROP TABLE IF EXISTS thread_messages; DROP TABLE IF EXISTS thread_metadata; DROP TABLE IF EXISTS orchestration_events; DROP TABLE IF EXISTS command_receipts; DROP TABLE IF EXISTS turn_executions; DROP TABLE IF EXISTS agents_projection; DROP TABLE IF EXISTS thread_activities; DROP TABLE IF EXISTS thread_summaries; DROP TABLE IF EXISTS thread_event_compactions; DROP TABLE IF EXISTS thread_read_bookmarks; DROP TABLE IF EXISTS thread_read_baselines; DROP TABLE IF EXISTS thread_file_touches; DROP TRIGGER IF EXISTS thread_messages_search_insert; DROP TRIGGER IF EXISTS thread_messages_search_update; DROP TRIGGER IF EXISTS thread_messages_search_delete; DROP TABLE IF EXISTS thread_message_search; DROP TABLE IF EXISTS thread_message_search_map; DROP TABLE IF EXISTS thread_message_search_state; DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS mailbox_messages; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS mailbox_queue_state; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP TABLE IF EXISTS agent_waits; CREATE TABLE agent_waits(wait_id TEXT PRIMARY KEY CHECK(length(wait_id)>0),agent_id TEXT NOT NULL,request_delivery_id TEXT NOT NULL,request_text TEXT NOT NULL,wakeup_note TEXT NOT NULL,routine_id TEXT,created_at TEXT NOT NULL,woken_at TEXT,wake_delivery_id TEXT); CREATE INDEX agent_waits_agent ON agent_waits(agent_id); CREATE INDEX agent_waits_routine ON agent_waits(routine_id) WHERE routine_id IS NOT NULL; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP TABLE IF EXISTS agent_waits; DROP INDEX IF EXISTS agent_routines_owner; DROP TABLE IF EXISTS agent_routines; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=22; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=21; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=20; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=19; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=18; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=17; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=16; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=15; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=14; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=13; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=12; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=11; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=10; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=9; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=8; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=7; 
    DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=6;
  `);
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='change_log'").get()).toBeDefined();
    store.db.prepare('INSERT INTO messages(id,conversation_id,created_at,data) VALUES(?,?,?,?)').run('m2', 'c1', 1, '{}');
    expect(log(store)).toHaveLength(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
