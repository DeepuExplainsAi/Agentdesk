import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store, HIGHEST_SUPPORTED_MIGRATION } from '../server/db';

// Spec file 03 row 13 (AUD-03-013): file deletion outbox with attempt counts, coalesced by a unique file path.
it('the migration is supported and is version 5', () => {
  expect(HIGHEST_SUPPORTED_MIGRATION).toBe(33);
});

it('a deletion for the same path is coalesced; attempts are counted; completion removes the row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-outbox-'));
  const store = new Store(dir);
  try {
    store.enqueueFileDeletion('/data/a.bin', 100);
    store.enqueueFileDeletion('/data/a.bin', 200);
    store.enqueueFileDeletion('/data/b.bin', 300);
    expect(store.fileDeletions().map((r) => r.filePath)).toEqual(['/data/a.bin', '/data/b.bin']);
    store.recordFileDeletionAttempt('/data/a.bin', 'busy');
    store.recordFileDeletionAttempt('/data/a.bin', 'busy again');
    expect(store.fileDeletions()[0]).toMatchObject({ filePath: '/data/a.bin', attempts: 2, lastError: 'busy again', queuedAt: 100 });
    store.completeFileDeletion('/data/a.bin');
    expect(store.fileDeletions().map((r) => r.filePath)).toEqual(['/data/b.bin']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database without the outbox is migrated on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-outbox-old-'));
  let store = new Store(dir);
  store.enqueueFileDeletion('/data/keep.bin', 5);
  store.db.exec(`DROP TABLE IF EXISTS thread_message_tombstones; DROP TABLE IF EXISTS thread_pinned_messages; DROP TABLE IF EXISTS provider_sessions; DROP TABLE IF EXISTS thread_messages; DROP TABLE IF EXISTS thread_metadata; DROP TABLE IF EXISTS orchestration_events; DROP TABLE IF EXISTS command_receipts; DROP TABLE IF EXISTS turn_executions; DROP TABLE IF EXISTS agents_projection; DROP TABLE IF EXISTS thread_activities; DROP TABLE IF EXISTS thread_summaries; DROP TABLE IF EXISTS thread_event_compactions; DROP TABLE IF EXISTS thread_read_bookmarks; DROP TABLE IF EXISTS thread_read_baselines; DROP TABLE IF EXISTS thread_file_touches; DROP TRIGGER IF EXISTS thread_messages_search_insert; DROP TRIGGER IF EXISTS thread_messages_search_update; DROP TRIGGER IF EXISTS thread_messages_search_delete; DROP TABLE IF EXISTS thread_message_search; DROP TABLE IF EXISTS thread_message_search_map; DROP TABLE IF EXISTS thread_message_search_state; DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS mailbox_messages; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS mailbox_queue_state; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP TABLE IF EXISTS agent_waits; CREATE TABLE agent_waits(wait_id TEXT PRIMARY KEY CHECK(length(wait_id)>0),agent_id TEXT NOT NULL,request_delivery_id TEXT NOT NULL,request_text TEXT NOT NULL,wakeup_note TEXT NOT NULL,routine_id TEXT,created_at TEXT NOT NULL,woken_at TEXT,wake_delivery_id TEXT); CREATE INDEX agent_waits_agent ON agent_waits(agent_id); CREATE INDEX agent_waits_routine ON agent_waits(routine_id) WHERE routine_id IS NOT NULL; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP TABLE IF EXISTS agent_waits; DROP INDEX IF EXISTS agent_routines_owner; DROP TABLE IF EXISTS agent_routines; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS agent_routine_runs; DELETE FROM migrations WHERE version=33; DELETE FROM migrations WHERE version=32; DELETE FROM migrations WHERE version=31; DELETE FROM migrations WHERE version=30; DELETE FROM migrations WHERE version=29; DELETE FROM migrations WHERE version=28; DELETE FROM migrations WHERE version=27; DELETE FROM migrations WHERE version=26; DELETE FROM migrations WHERE version=25; DELETE FROM migrations WHERE version=24; DELETE FROM migrations WHERE version=23; DELETE FROM migrations WHERE version=22; DELETE FROM migrations WHERE version=21; DELETE FROM migrations WHERE version=20; DELETE FROM migrations WHERE version=19; DELETE FROM migrations WHERE version=18; DELETE FROM migrations WHERE version=17; DELETE FROM migrations WHERE version=16; DELETE FROM migrations WHERE version=15; DELETE FROM migrations WHERE version=14; DELETE FROM migrations WHERE version=13; DELETE FROM migrations WHERE version=12; DELETE FROM migrations WHERE version=11; DELETE FROM migrations WHERE version=10; DELETE FROM migrations WHERE version=9; DELETE FROM migrations WHERE version=8; DELETE FROM migrations WHERE version=7; DROP TABLE IF EXISTS file_deletion_outbox; DROP TRIGGER IF EXISTS message_change_insert; DROP TRIGGER IF EXISTS message_change_update; DROP TRIGGER IF EXISTS message_change_delete; DROP TABLE IF EXISTS change_log; DELETE FROM migrations WHERE version IN (5,6);`);
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='file_deletion_outbox'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=5').get()).toBeDefined();
    store.enqueueFileDeletion('/data/after.bin', 6);
    expect(store.fileDeletions()).toHaveLength(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
