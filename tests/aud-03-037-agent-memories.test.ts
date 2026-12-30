import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Agent Memories, Selection Tiers and Search (3 Structures)" (AUD-03-037).
// Memories: memory id key; unique (agent, normalized text); text; origin (automatic or manual); source turn id;
// nullable associated website domain (1 to 253 characters); created and updated timestamps; sequence.
// Selections: memory id key, cascading foreign key to memories; inclusion tier (essential or searchable, default
// searchable); user-controlled flag 0/1 (default 0); revision >= 0 (default 0).
// Search: unicode61 FTS5 table over memory text, kept in step by insert, update and delete triggers.

const memory = (store: Store, id: string, agent: string, text: string, normalized = text.toLowerCase(), domain: string | null = null, origin = 'manual') =>
  store.db
    .prepare(
      'INSERT INTO agent_memories(memory_id, agent_id, text, normalized_text, origin, source_turn_id, associated_domain, created_at, updated_at, sequence) VALUES (?,?,?,?,?,?,?,?,?,?)',
    )
    .run(id, agent, text, normalized, origin, null, domain, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 0);

it('migration 31 creates the memories, selections and search structures', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-memories-'));
  const store = new Store(dir);
  try {
    const names = store.db
      .prepare("SELECT name FROM sqlite_master WHERE name IN ('agent_memories','agent_memory_selections','agent_memory_search')")
      .all()
      .map((r: any) => r.name)
      .sort();
    expect(names).toEqual(['agent_memories', 'agent_memory_search', 'agent_memory_selections']);
    const pk = (store.db.prepare("PRAGMA table_info('agent_memories')").all() as Array<{ name: string; pk: number }>).find((c) => c.pk === 1);
    expect(pk?.name).toBe('memory_id');
    const idx = store.db.prepare("PRAGMA index_list('agent_memories')").all().map((r: any) => r.name as string);
    expect(idx).toEqual(expect.arrayContaining(['agent_memories_agent', 'agent_memories_domain']));
    const trg = store.db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name='agent_memories' ORDER BY name").all().map((r: any) => r.name);
    expect(trg).toEqual(expect.arrayContaining(['agent_memories_search_delete', 'agent_memories_search_insert', 'agent_memories_search_update']));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=31').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a normalized text is unique per agent, and the origin is automatic or manual', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-memories-unique-'));
  const store = new Store(dir);
  try {
    memory(store, 'm1', 'a1', 'Likes Tea');
    expect(() => memory(store, 'm2', 'a1', 'likes tea', 'likes tea')).toThrow();
    memory(store, 'm3', 'a2', 'likes tea', 'likes tea');
    expect(() => memory(store, 'm4', 'a1', 'Other', 'other', null, 'imported')).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the website domain is null or 1 to 253 characters', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-memories-domain-'));
  const store = new Store(dir);
  try {
    memory(store, 'm1', 'a1', 'one', 'one', null);
    memory(store, 'm2', 'a1', 'two', 'two', 'example.com');
    expect(() => memory(store, 'm3', 'a1', 'three', 'three', '')).toThrow();
    expect(() => memory(store, 'm4', 'a1', 'four', 'four', 'd'.repeat(254))).toThrow();
    memory(store, 'm5', 'a1', 'five', 'five', 'd'.repeat(253));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('selections default to searchable, user flag 0 and revision 0, and cascade with the memory', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-memories-sel-'));
  const store = new Store(dir);
  try {
    memory(store, 'm1', 'a1', 'prefers dark mode');
    store.db.prepare('INSERT INTO agent_memory_selections(memory_id) VALUES (?)').run('m1');
    const row = store.db.prepare("SELECT inclusion_tier, user_controlled, revision FROM agent_memory_selections WHERE memory_id = 'm1'").get();
    expect(row).toEqual({ inclusion_tier: 'searchable', user_controlled: 0, revision: 0 });
    expect(() => store.db.prepare('INSERT INTO agent_memory_selections(memory_id, inclusion_tier) VALUES (?,?)').run('m1', 'pinned')).toThrow();
    store.db.prepare("DELETE FROM agent_memories WHERE memory_id = 'm1'").run();
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_memory_selections').get() as { n: number };
    expect(n.n).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('search finds memory text, and insert, update and delete keep the index in step', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-memories-fts-'));
  const store = new Store(dir);
  try {
    const found = (q: string) =>
      store.db.prepare('SELECT m.memory_id AS id FROM agent_memory_search JOIN agent_memories AS m ON m.rowid = agent_memory_search.rowid WHERE agent_memory_search MATCH ? ORDER BY m.memory_id').all(q).map((r: any) => r.id);
    memory(store, 'm1', 'a1', 'prefers dark mode');
    expect(found('dark')).toEqual(['m1']);
    store.db.prepare("UPDATE agent_memories SET text = 'prefers light theme', normalized_text = 'prefers light theme' WHERE memory_id = 'm1'").run();
    expect(found('dark')).toEqual([]);
    expect(found('light')).toEqual(['m1']);
    store.db.prepare("DELETE FROM agent_memories WHERE memory_id = 'm1'").run();
    expect(found('light')).toEqual([]);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains the memory structures on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-memories-old-'));
  let store = new Store(dir);
  store.db.exec('DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 31;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='agent_memory_search'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=31').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
