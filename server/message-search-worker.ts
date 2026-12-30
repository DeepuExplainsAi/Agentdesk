// Spec file 00 row 224 and file 01 row 056 (AUD-00-224-A): conversation full-text search off the main thread. A worker thread opens
// the database read-only and runs one MATCH query on the trigram index. The query is quoted term by term, so operator characters
// are plain text and never an error.
import { Worker } from 'node:worker_threads';

const MAX_LIMIT = 200;
const MAX_TERMS = 16;

const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
try {
  const db = new DatabaseSync(workerData.path, { readOnly: true });
  const rows = db.prepare(workerData.sql).all(...workerData.params);
  db.close();
  parentPort.postMessage({ ok: true, rows });
} catch (error) {
  parentPort.postMessage({ ok: false, error: String(error && error.message) });
}
`;

const MESSAGE_SQL =
  'SELECT m.thread_id AS thread_id, m.message_id AS message_id FROM thread_message_search s ' +
  'JOIN thread_message_search_map m ON m.search_row_id = s.rowid ' +
  'WHERE thread_message_search MATCH ? LIMIT ?';
const TITLE_SQL =
  'SELECT m.thread_id AS thread_id FROM thread_title_search s ' +
  'JOIN thread_title_search_map m ON m.search_row_id = s.rowid ' +
  'WHERE thread_title_search MATCH ? LIMIT ?';

function runSearch<T>(dbPath: string, sql: string, match: string, limit: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, { eval: true, workerData: { path: dbPath, sql, params: [match, limit] } });
    worker.once('message', (reply: { ok: boolean; rows?: T[]; error?: string }) => {
      if (reply.ok) resolve(reply.rows ?? []);
      else reject(new Error(reply.error ?? 'Search failed'));
    });
    worker.once('error', reject);
  });
}

function checkLimit(limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw new Error(`Search limit must be 1 to ${MAX_LIMIT}`);
}

/** Each term in double quotes (inner quotes doubled), joined as an implicit AND. */
export function ftsMatchExpression(query: string): string {
  const terms = query.trim().split(/\s+/).filter(Boolean).slice(0, MAX_TERMS);
  if (terms.length === 0) throw new Error('Search query is required');
  return terms.map((term) => '"' + term.replace(/"/g, '""') + '"').join(' ');
}

export function searchMessages(
  dbPath: string,
  query: string,
  limit: number,
): Promise<Array<{ threadId: string; messageId: string }>> {
  const match = ftsMatchExpression(query);
  checkLimit(limit);
  return runSearch<{ thread_id: string; message_id: string }>(dbPath, MESSAGE_SQL, match, limit).then((rows) =>
    rows.map((r) => ({ threadId: r.thread_id, messageId: r.message_id })),
  );
}

/** AUD-00-224 slice B: thread ids whose title matches every term. */
export function searchThreadTitles(dbPath: string, query: string, limit: number): Promise<string[]> {
  const match = ftsMatchExpression(query);
  checkLimit(limit);
  return runSearch<{ thread_id: string }>(dbPath, TITLE_SQL, match, limit).then((rows) => rows.map((r) => r.thread_id));
}
