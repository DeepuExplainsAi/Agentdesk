import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { backfillMessageSearch } from '../server/message-search-backfill';

// Spec file 03 row "Thread Message Search Index (3 Structures)" (AUD-03-027), backfill clause: messages that
// existed before the triggers are indexed in batches, resumable from the stored rowid, and the state singleton
// records completion. Messages the triggers already indexed are not indexed twice.

const thread = (store: Store) =>
  store.put('threads', { id: 't1', agentId: 'a1', name: 'T', archived: false, createdAt: 1 } as any);
const msg = (store: Store, id: string, text: string) =>
  store.db
    .prepare(
      'INSERT INTO thread_messages(thread_id, message_id, turn_id, author_role, delivery_status, item_type, created_at, ordinal_position, content_json, last_event_sequence) VALUES (?,?,?,?,?,?,?,?,?,?)',
    )
    .run('t1', id, null, 'person', 'delivered', null, '2026-01-01T00:00:00Z', 1, JSON.stringify({ text }), 0);
const withoutTriggers = (store: Store, fn: () => void) => {
  store.db.exec('DROP TRIGGER thread_messages_search_insert');
  try {
    fn();
  } finally {
    store.db.exec(
      "CREATE TRIGGER thread_messages_search_insert AFTER INSERT ON thread_messages BEGIN INSERT INTO thread_message_search_map(thread_id, message_id) VALUES (NEW.thread_id, NEW.message_id); INSERT INTO thread_message_search(rowid, body) SELECT search_row_id, COALESCE(json_extract(NEW.content_json, '$.text'), '') FROM thread_message_search_map WHERE thread_id = NEW.thread_id AND message_id = NEW.message_id; END;",
    );
  }
};
const found = (store: Store, q: string) =>
  store.db
    .prepare('SELECT map.message_id AS m FROM thread_message_search JOIN thread_message_search_map AS map ON map.search_row_id = thread_message_search.rowid WHERE thread_message_search MATCH ? ORDER BY map.message_id')
    .all(q)
    .map((r: any) => r.m);
const state = (store: Store) =>
  store.db.prepare('SELECT backfill_complete AS c, last_backfilled_rowid AS r FROM thread_message_search_state WHERE id = 1').get() as { c: number; r: number };

it('indexes pre-existing messages and marks the backfill complete', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-search-backfill-'));
  const store = new Store(dir);
  try {
    thread(store);
    withoutTriggers(store, () => {
      msg(store, 'm1', 'alpha beta');
      msg(store, 'm2', 'alpha gamma');
    });
    expect(found(store, 'alpha')).toEqual([]);
    const result = backfillMessageSearch(store.db, 500);
    expect(result).toEqual({ processed: 2, complete: true });
    expect(found(store, 'alpha')).toEqual(['m1', 'm2']);
    expect(state(store).c).toBe(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('runs in batches that resume from the stored rowid, and a finished backfill does nothing more', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-search-batch-'));
  const store = new Store(dir);
  try {
    thread(store);
    withoutTriggers(store, () => {
      msg(store, 'm1', 'delta one');
      msg(store, 'm2', 'delta two');
      msg(store, 'm3', 'delta three');
    });
    expect(backfillMessageSearch(store.db, 2)).toEqual({ processed: 2, complete: false });
    expect(state(store).c).toBe(0);
    expect(state(store).r).toBeGreaterThan(0);
    expect(backfillMessageSearch(store.db, 2)).toEqual({ processed: 1, complete: true });
    expect(backfillMessageSearch(store.db, 2)).toEqual({ processed: 0, complete: true });
    expect(found(store, 'delta')).toEqual(['m1', 'm2', 'm3']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('messages the triggers already indexed are not indexed twice', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-search-once-'));
  const store = new Store(dir);
  try {
    thread(store);
    msg(store, 'm1', 'echo chamber');
    withoutTriggers(store, () => msg(store, 'm2', 'echo missing'));
    backfillMessageSearch(store.db, 500);
    expect(found(store, 'echo')).toEqual(['m1', 'm2']);
    const maps = store.db.prepare('SELECT COUNT(*) AS n FROM thread_message_search_map').get() as { n: number };
    expect(maps.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
