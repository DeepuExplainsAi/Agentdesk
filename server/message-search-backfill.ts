// AUD-03-027 backfill: indexes thread messages that existed before the search triggers, in rowid batches.
// Resumable from the stored rowid; the singleton state row records completion. Messages with a map row are skipped.
import type { DatabaseSync } from 'node:sqlite';

export interface BackfillResult {
  processed: number;
  complete: boolean;
}

export function backfillMessageSearch(db: DatabaseSync, batchSize = 500): BackfillResult {
  if (!Number.isSafeInteger(batchSize) || batchSize < 1) throw new Error('batchSize must be a positive integer');
  const state = db
    .prepare('SELECT backfill_complete AS c, last_backfilled_rowid AS r FROM thread_message_search_state WHERE id = 1')
    .get() as { c: number; r: number };
  if (state.c === 1) return { processed: 0, complete: true };
  const rows = db
    .prepare('SELECT rowid AS r, thread_id, message_id, content_json FROM thread_messages WHERE rowid > ? ORDER BY rowid LIMIT ?')
    .all(state.r, batchSize) as Array<{ r: number; thread_id: string; message_id: string; content_json: string }>;
  const findMap = db.prepare('SELECT search_row_id AS id FROM thread_message_search_map WHERE thread_id = ? AND message_id = ?');
  const insertMap = db.prepare('INSERT INTO thread_message_search_map(thread_id, message_id) VALUES (?, ?)');
  const insertText = db.prepare('INSERT INTO thread_message_search(rowid, body) VALUES (?, ?)');
  const setState = db.prepare('UPDATE thread_message_search_state SET backfill_complete = ?, last_backfilled_rowid = ? WHERE id = 1');
  let last = state.r;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const row of rows) {
      if (!findMap.get(row.thread_id, row.message_id)) {
        const text = (JSON.parse(row.content_json) as { text?: unknown }).text;
        insertMap.run(row.thread_id, row.message_id);
        const mapped = findMap.get(row.thread_id, row.message_id) as { id: number };
        insertText.run(mapped.id, typeof text === 'string' ? text : '');
      }
      last = row.r;
    }
    const complete = rows.length < batchSize;
    setState.run(complete ? 1 : 0, last);
    db.exec('COMMIT');
    return { processed: rows.length, complete };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
