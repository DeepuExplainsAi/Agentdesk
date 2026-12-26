import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Provider CLI Sessions" (AUD-03-018): unique (provider family, external session id),
// three-value state, thread-indexed, cascading from Threads.
const thread = (id: string) => ({ id, agentId: 'a1', name: 'T', archived: false, createdAt: 1 }) as any;
const insertSql =
  'INSERT INTO provider_sessions(id, thread_id, provider_family, external_session_id, model_id, reasoning_effort, state, resume_pointer, created_at, updated_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?,?,?)';
const row = (id: string, threadId: string, family: string, ext: string, state = 'active') =>
  [id, threadId, family, ext, 'model-x', 'default', state, null, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0] as const;

it('migration 8 creates provider_sessions with the thread index', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-prov-sessions-'));
  const store = new Store(dir);
  try {
    const cols = store.db.prepare("PRAGMA table_info('provider_sessions')").all().map((r: any) => r.name);
    expect(cols).toEqual(expect.arrayContaining(['id', 'thread_id', 'provider_family', 'external_session_id', 'state', 'resume_pointer', 'last_event_sequence']));
    const idx = store.db.prepare("PRAGMA index_list('provider_sessions')").all().map((r: any) => r.name);
    expect(idx).toEqual(expect.arrayContaining([expect.stringContaining('thread')]));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=8').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the provider family and external session id pair is unique', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-prov-unique-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    store.put('threads', thread('t2'));
    const insert = store.db.prepare(insertSql);
    insert.run(...row('s1', 't1', 'codex', 'ext-1'));
    expect(() => insert.run(...row('s2', 't2', 'codex', 'ext-1'))).toThrow();
    insert.run(...row('s3', 't2', 'claude', 'ext-1'));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('state is one of active, inactive or failed, and the family is a known provider adapter', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-prov-enum-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    const insert = store.db.prepare(insertSql);
    insert.run(...row('s1', 't1', 'gemini', 'e1', 'inactive'));
    insert.run(...row('s2', 't1', 'acp', 'e2', 'failed'));
    expect(() => insert.run(...row('s3', 't1', 'gemini', 'e3', 'paused'))).toThrow();
    expect(() => insert.run(...row('s4', 't1', 'unknown-cli', 'e4', 'active'))).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deleting the thread removes its provider sessions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-prov-cascade-'));
  const store = new Store(dir);
  try {
    store.put('threads', thread('t1'));
    store.db.prepare(insertSql).run(...row('s1', 't1', 'opencode', 'e1'));
    store.remove('threads', 't1');
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM provider_sessions').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains the provider_sessions table on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-prov-old-'));
  let store = new Store(dir);
  store.put('threads', thread('t-old'));
  store.db.exec('DROP TABLE IF EXISTS orchestration_events; DROP TABLE IF EXISTS command_receipts; DROP TABLE IF EXISTS thread_read_bookmarks; DROP TRIGGER IF EXISTS thread_messages_search_insert; DROP TRIGGER IF EXISTS thread_messages_search_update; DROP TRIGGER IF EXISTS thread_messages_search_delete; DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS mailbox_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=22; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=21; DROP TABLE IF EXISTS thread_message_search; DROP TABLE IF EXISTS thread_message_search_map; DROP TABLE IF EXISTS thread_message_search_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=20; DROP TABLE IF EXISTS thread_file_touches; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=19; DROP TABLE IF EXISTS thread_read_baselines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=18; DROP TABLE IF EXISTS thread_event_compactions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=17; DROP TABLE IF EXISTS thread_summaries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=16; DROP TABLE IF EXISTS thread_activities; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=15; DROP TABLE IF EXISTS agents_projection; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=14; DROP TABLE IF EXISTS turn_executions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=13; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version=12; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 11; DROP TABLE IF EXISTS thread_metadata; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 10; DROP TABLE IF EXISTS thread_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 9; DROP TABLE IF EXISTS provider_sessions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DELETE FROM migrations WHERE version=34; DELETE FROM migrations WHERE version = 8;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='provider_sessions'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=8').get()).toBeDefined();
    expect(store.db.prepare("SELECT thread_id FROM thread_projection WHERE thread_id='t-old'").get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
