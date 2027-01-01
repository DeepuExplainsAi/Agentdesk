import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Mailbox Messages" (AUD-03-029): the durable root for every queued agent prompt or
// inter-agent transfer. Message id is the text key; sender kind; nullable sender agent id; body text;
// nullable reply-to message id; created timestamp; validated payload JSON; last event sequence.
const insertSql =
  'INSERT INTO mailbox_messages(message_id, sender_kind, sender_agent_id, body_text, reply_to_message_id, created_at, payload_json, last_event_sequence) VALUES (?,?,?,?,?,?,?,?)';

it('migration 22 creates mailbox_messages with the message id as primary key', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-msg-'));
  const store = new Store(dir);
  try {
    const cols = store.db.prepare("PRAGMA table_info('mailbox_messages')").all() as Array<{ name: string; pk: number; notnull: number }>;
    expect(cols.map((c) => c.name).sort()).toEqual(
      ['body_text', 'created_at', 'last_event_sequence', 'message_id', 'payload_json', 'reply_to_message_id', 'sender_agent_id', 'sender_kind'].sort(),
    );
    expect(cols.find((c) => c.pk === 1)?.name).toBe('message_id');
    expect(cols.find((c) => c.name === 'sender_agent_id')?.notnull).toBe(0);
    expect(cols.find((c) => c.name === 'reply_to_message_id')?.notnull).toBe(0);
    expect(cols.find((c) => c.name === 'body_text')?.notnull).toBe(1);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=22').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('accepts a message with a sender agent and a reply, and a message with neither', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-msg-null-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(insertSql);
    insert.run('m1', 'person', null, 'hello', null, '2026-01-01T00:00:00Z', '{}', 0);
    insert.run('m2', 'agent', 'a1', 'reply', 'm1', '2026-01-01T00:00:01Z', '{"kind":"transfer"}', 1);
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM mailbox_messages').get() as { n: number };
    expect(n.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('rejects a duplicate message id, invalid payload JSON, an empty sender kind, and a negative event sequence', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-msg-bad-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(insertSql);
    insert.run('m1', 'person', null, 'hello', null, '2026-01-01T00:00:00Z', '{}', 0);
    expect(() => insert.run('m1', 'person', null, 'again', null, '2026-01-01T00:00:00Z', '{}', 0)).toThrow();
    expect(() => insert.run('m2', 'person', null, 'x', null, '2026-01-01T00:00:00Z', 'not json', 0)).toThrow();
    expect(() => insert.run('m3', '', null, 'x', null, '2026-01-01T00:00:00Z', '{}', 0)).toThrow();
    expect(() => insert.run('m4', 'person', null, 'x', null, '2026-01-01T00:00:00Z', '{}', -1)).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains mailbox_messages on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-msg-old-'));
  let store = new Store(dir);
  store.db.exec('DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS mailbox_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 22;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='mailbox_messages'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=22').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
