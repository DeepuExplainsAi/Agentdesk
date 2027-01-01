import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Mailbox Deliveries" (AUD-03-030): delivery id is the key; message id is a cascading foreign
// key to mailbox_messages; recipient agent id; delivery status; nullable turn id and error text; created
// timestamp; validated metadata JSON; last event sequence. Indexed by message id and recipient agent id.
const message = (store: Store, id: string) =>
  store.db
    .prepare('INSERT INTO mailbox_messages(message_id, sender_kind, sender_agent_id, body_text, reply_to_message_id, created_at, payload_json, last_event_sequence) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, 'person', null, 'hi', null, '2026-01-01T00:00:00Z', '{}', 0);
const delivery = (store: Store, id: string, messageId: string, agent: string, status = 'queued', meta = '{}') =>
  store.db
    .prepare(
      'INSERT INTO mailbox_deliveries(delivery_id, message_id, recipient_agent_id, delivery_status, turn_id, error_text, created_at, metadata_json, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?)',
    )
    .run(id, messageId, agent, status, null, null, '2026-01-01T00:00:00Z', meta, 0);

it('migration 23 creates mailbox_deliveries with its two lookup indexes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-del-'));
  const store = new Store(dir);
  try {
    const cols = store.db.prepare("PRAGMA table_info('mailbox_deliveries')").all() as Array<{ name: string; pk: number; notnull: number }>;
    expect(cols.map((c) => c.name).sort()).toEqual(
      ['created_at', 'delivery_id', 'delivery_status', 'error_text', 'last_event_sequence', 'message_id', 'metadata_json', 'recipient_agent_id', 'turn_id'].sort(),
    );
    expect(cols.find((c) => c.pk === 1)?.name).toBe('delivery_id');
    const idx = store.db.prepare("PRAGMA index_list('mailbox_deliveries')").all().map((r: any) => r.name as string);
    expect(idx).toEqual(expect.arrayContaining(['mailbox_deliveries_message', 'mailbox_deliveries_recipient']));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=23').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a delivery must point at an existing message, and deleting the message removes its deliveries', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-del-fk-'));
  const store = new Store(dir);
  try {
    expect(() => delivery(store, 'd0', 'missing', 'a1')).toThrow();
    message(store, 'm1');
    delivery(store, 'd1', 'm1', 'a1');
    delivery(store, 'd2', 'm1', 'a2');
    store.db.prepare('DELETE FROM mailbox_messages WHERE message_id = ?').run('m1');
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM mailbox_deliveries').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('lists a recipient queue by recipient agent id, and rejects invalid metadata JSON', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-del-queue-'));
  const store = new Store(dir);
  try {
    message(store, 'm1');
    delivery(store, 'd1', 'm1', 'a1');
    delivery(store, 'd2', 'm1', 'a2');
    delivery(store, 'd3', 'm1', 'a1', 'delivered');
    expect(() => delivery(store, 'd4', 'm1', 'a1', 'queued', 'not json')).toThrow();
    const queued = store.db
      .prepare("SELECT delivery_id FROM mailbox_deliveries WHERE recipient_agent_id = 'a1' AND delivery_status = 'queued'")
      .all()
      .map((r: any) => r.delivery_id);
    expect(queued).toEqual(['d1']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains mailbox_deliveries on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-del-old-'));
  let store = new Store(dir);
  store.db.exec('DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 23;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='mailbox_deliveries'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=23').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
