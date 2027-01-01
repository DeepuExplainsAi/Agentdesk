import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Schema Evolution and Integrity Validation" (AUD-03-003), post-migration finalization:
// a truncating log checkpoint, a full vacuum, foreign-key constraint verification and a 20-row quick check.
// Finalization runs only on an open that applied at least one migration.

it('finalizeAfterMigration returns a clean report on a healthy database', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-finalize-ok-'));
  const store = new Store(dir);
  try {
    const report = store.finalizeAfterMigration();
    expect(report.checkpointBusy).toBe(0);
    expect(report.vacuumed).toBe(true);
    expect(report.foreignKeyViolations).toBe(0);
    expect(report.quickCheck).toBe('ok');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('foreign-key violations are counted in the report, not hidden', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-finalize-fk-'));
  const store = new Store(dir);
  try {
    store.db.exec('PRAGMA foreign_keys=OFF');
    store.db
      .prepare('INSERT INTO mailbox_deliveries(delivery_id, message_id, recipient_agent_id, delivery_status, turn_id, error_text, created_at, metadata_json, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)')
      .run('d1', 'missing-message', 'a1', 'queued', null, null, '2026-01-01T00:00:00Z', '{}', 0);
    store.db.exec('PRAGMA foreign_keys=ON');
    expect(store.finalizeAfterMigration().foreignKeyViolations).toBe(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an open that applies a migration runs finalization once; a later open with nothing to migrate does not', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-finalize-open-'));
  let store = new Store(dir);
  store.close();
  // Rewind the newest migration so the next open applies it again.
  store = new Store(dir);
  store.db.exec('DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 25;');
  store.close();
  const spy = vi.spyOn(Store.prototype, 'finalizeAfterMigration');
  try {
    store = new Store(dir);
    expect(spy).toHaveBeenCalledTimes(1);
    store.close();
    spy.mockClear();
    store = new Store(dir);
    expect(spy).not.toHaveBeenCalled();
  } finally {
    spy.mockRestore();
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
