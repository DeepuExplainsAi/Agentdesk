import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Attachment Files Registry" (AUD-03-035): attachment id is the text key; owner kind; owner id;
// original filename; storage path; validated metadata JSON (MIME type, byte size, SHA-256 checksum, media
// dimensions, draft TTL); created timestamp; last event sequence. Indexed by (owner kind, owner id) and
// (owner kind, attachment id).
const SHA = 'a'.repeat(64);
const meta = (sha: string | null = SHA) =>
  JSON.stringify({ mime: 'image/png', byteSize: 2048, ...(sha === null ? {} : { sha256: sha }), width: 10, height: 10, draftTtlMs: 86400000 });
const insert = (store: Store, id: string, ownerKind: string, ownerId: string, metadata: string) =>
  store.db
    .prepare(
      'INSERT INTO attachment_files(attachment_id, owner_kind, owner_id, original_filename, storage_path, metadata_json, created_at, last_event_sequence) VALUES (?,?,?,?,?,?,?,?)',
    )
    .run(id, ownerKind, ownerId, 'photo.png', 'attachments/' + id, metadata, '2026-01-01T00:00:00Z', 0);

it('migration 29 creates attachment_files keyed by attachment id, with both owner indexes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-attach-'));
  const store = new Store(dir);
  try {
    const cols = store.db.prepare("PRAGMA table_info('attachment_files')").all() as Array<{ name: string; pk: number }>;
    expect(cols.map((c) => c.name).sort()).toEqual(
      ['attachment_id', 'created_at', 'last_event_sequence', 'metadata_json', 'original_filename', 'owner_id', 'owner_kind', 'storage_path'].sort(),
    );
    expect(cols.find((c) => c.pk === 1)?.name).toBe('attachment_id');
    const idx = store.db.prepare("PRAGMA index_list('attachment_files')").all().map((r: any) => r.name as string);
    expect(idx).toEqual(expect.arrayContaining(['attachment_files_owner', 'attachment_files_owner_attachment']));
    const cols2 = (name: string) =>
      (store.db.prepare(`PRAGMA index_info('${name}')`).all() as Array<{ name: string }>).map((c) => c.name);
    expect(cols2('attachment_files_owner')).toEqual(['owner_kind', 'owner_id']);
    expect(cols2('attachment_files_owner_attachment')).toEqual(['owner_kind', 'attachment_id']);
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=29').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('stores an attachment whose metadata carries a 64-character SHA-256 checksum', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-attach-ok-'));
  const store = new Store(dir);
  try {
    insert(store, 'x1', 'message', 'm1', meta());
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM attachment_files').get() as { n: number };
    expect(n.n).toBe(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses metadata that is not valid JSON, or that lacks a 64-character SHA-256 checksum', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-attach-bad-'));
  const store = new Store(dir);
  try {
    expect(() => insert(store, 'x2', 'message', 'm1', 'not json')).toThrow();
    expect(() => insert(store, 'x3', 'message', 'm1', meta(null))).toThrow();
    expect(() => insert(store, 'x4', 'message', 'm1', meta('short'))).toThrow();
    expect(() => insert(store, 'x5', '', 'm1', meta())).toThrow();
    expect(() => insert(store, 'x1', 'message', 'm1', meta())).not.toThrow();
    expect(() => insert(store, 'x1', 'message', 'm1', meta())).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('finds attachments by owner kind and owner id', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-attach-owner-'));
  const store = new Store(dir);
  try {
    insert(store, 'x1', 'message', 'm1', meta());
    insert(store, 'x2', 'message', 'm2', meta());
    insert(store, 'x3', 'draft', 'm1', meta());
    const rows = store.db
      .prepare("SELECT attachment_id FROM attachment_files WHERE owner_kind = 'message' AND owner_id = 'm1'")
      .all()
      .map((r: any) => r.attachment_id);
    expect(rows).toEqual(['x1']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains attachment_files on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-attach-old-'));
  let store = new Store(dir);
  store.db.exec('DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 29;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='attachment_files'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=29').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
