// AUD-03-028 resumable provider history import over the three staging tables (migration 21).
// A job is keyed by session id and unique on (provider, external id). Its state moves pending, active,
// complete or failed; complete is terminal. Staged items and turns are duplicate-free by key. A resume reads
// the items that are not yet imported.
import type { DatabaseSync } from 'node:sqlite';

export type ImportState = 'pending' | 'active' | 'complete' | 'failed';

const NEXT_STATE: Readonly<Record<ImportState, readonly ImportState[]>> = {
  pending: ['active', 'failed'],
  active: ['complete', 'failed'],
  failed: ['active'],
  complete: [],
};

export interface ImportJobRef {
  sessionId: string;
  state: ImportState;
  created: boolean;
}

export function ensureImportJob(
  db: DatabaseSync,
  input: { sessionId: string; provider: string; externalId: string; now: number },
): ImportJobRef {
  const existing = db
    .prepare('SELECT session_id AS sessionId, import_state AS state FROM provider_history_import_jobs WHERE provider = ? AND external_id = ?')
    .get(input.provider, input.externalId) as { sessionId: string; state: ImportState } | undefined;
  if (existing) return { ...existing, created: false };
  db.prepare(
    'INSERT INTO provider_history_import_jobs(session_id, provider, external_id, thread_id, sync_bookmark_json, import_state, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
  ).run(input.sessionId, input.provider, input.externalId, null, null, 'pending', input.now, input.now);
  return { sessionId: input.sessionId, state: 'pending', created: true };
}

export function setImportState(db: DatabaseSync, sessionId: string, next: ImportState, now: number): void {
  const row = db.prepare('SELECT import_state AS state FROM provider_history_import_jobs WHERE session_id = ?').get(sessionId) as
    | { state: ImportState }
    | undefined;
  if (!row) throw new Error(`no import job for session ${sessionId}`);
  if (!NEXT_STATE[row.state].includes(next)) throw new Error(`import cannot move from ${row.state} to ${next}`);
  db.prepare('UPDATE provider_history_import_jobs SET import_state = ?, updated_at = ? WHERE session_id = ?').run(next, now, sessionId);
}

export function stageTurn(
  db: DatabaseSync,
  sessionId: string,
  turnId: string,
  turn: { status: string; startedEpoch: number; complete: boolean },
): void {
  db.prepare(
    `INSERT INTO provider_history_staging_turns(session_id, turn_id, turn_status, started_epoch, complete, imported)
     VALUES (?,?,?,?,?,0)
     ON CONFLICT(session_id, turn_id) DO UPDATE SET turn_status = excluded.turn_status, started_epoch = excluded.started_epoch, complete = excluded.complete`,
  ).run(sessionId, turnId, turn.status, turn.startedEpoch, turn.complete ? 1 : 0);
}

export function stageItem(db: DatabaseSync, sessionId: string, turnId: string, itemKey: string, itemIndex: number, itemJson: string): boolean {
  const result = db
    .prepare(
      'INSERT OR IGNORE INTO provider_history_staging_items(session_id, turn_id, item_key, item_index, item_json, imported) VALUES (?,?,?,?,?,0)',
    )
    .run(sessionId, turnId, itemKey, itemIndex, itemJson);
  return Number(result.changes) === 1;
}

export interface StagedItem {
  turnId: string;
  itemKey: string;
  itemIndex: number;
  itemJson: string;
}

export function pendingItems(db: DatabaseSync, sessionId: string, limit: number): StagedItem[] {
  return (
    db
      .prepare(
        'SELECT turn_id AS turnId, item_key AS itemKey, item_index AS itemIndex, item_json AS itemJson FROM provider_history_staging_items WHERE session_id = ? AND imported = 0 ORDER BY turn_id, item_index LIMIT ?',
      )
      .all(sessionId, limit) as unknown as StagedItem[]
  );
}

export function markItemsImported(db: DatabaseSync, sessionId: string, keys: Array<{ turnId: string; itemKey: string }>): number {
  const stmt = db.prepare('UPDATE provider_history_staging_items SET imported = 1 WHERE session_id = ? AND turn_id = ? AND item_key = ? AND imported = 0');
  let changed = 0;
  for (const k of keys) changed += Number(stmt.run(sessionId, k.turnId, k.itemKey).changes);
  return changed;
}

export function resumableImportSessions(db: DatabaseSync): string[] {
  return (
    db
      .prepare("SELECT session_id AS s FROM provider_history_import_jobs WHERE import_state IN ('pending','active') ORDER BY session_id")
      .all() as Array<{ s: string }>
  ).map((r) => r.s);
}
