// Spec file 03 row "Provider History Index DB" (AUD-03-008): one index database per thread over the external
// CLI logs, with Log Entries, Selected Sequences, Index Metadata and Turn Boundaries.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const HISTORY_INDEX_VERSION = 1;

// Thread ids become file names: only plain characters, so the index stays inside its folder.
const PLAIN_NAME = /^[A-Za-z0-9_-]{1,128}$/;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS log_entries(
  seq INTEGER PRIMARY KEY CHECK(seq > 0),
  uuid TEXT NOT NULL UNIQUE CHECK(length(uuid) > 0),
  byte_offset INTEGER NOT NULL CHECK(byte_offset >= 0),
  byte_length INTEGER NOT NULL CHECK(byte_length >= 0),
  parent_uuid TEXT,
  tool_use_parent_uuid TEXT,
  agent_parent_uuid TEXT,
  is_sidechain INTEGER NOT NULL CHECK(is_sidechain IN (0, 1)),
  is_meta INTEGER NOT NULL CHECK(is_meta IN (0, 1)),
  compaction_metadata TEXT,
  is_user_visible INTEGER NOT NULL CHECK(is_user_visible IN (0, 1))
);
CREATE TABLE IF NOT EXISTS selected_sequences(seq INTEGER PRIMARY KEY CHECK(seq > 0));
CREATE TABLE IF NOT EXISTS index_metadata(key TEXT PRIMARY KEY CHECK(length(key) > 0), value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS turn_boundaries(
  turn_id TEXT PRIMARY KEY CHECK(length(turn_id) > 0),
  start_seq INTEGER NOT NULL,
  end_seq INTEGER NOT NULL,
  timestamp TEXT NOT NULL,
  final_answer_uuid TEXT,
  CHECK(start_seq <= end_seq)
);
`;

/** Opens (creating if needed) the per-thread history index at <dataDir>/history-index/<threadId>.db. */
export function openHistoryIndex(dataDir: string, threadId: string): DatabaseSync {
  if (!PLAIN_NAME.test(threadId)) throw new Error('Thread id is not a valid history index name');
  const folder = join(dataDir, 'history-index');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(folder, `${threadId}.db`));
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
  db.exec(SCHEMA);
  db.prepare("INSERT INTO index_metadata(key, value) VALUES ('version', ?) ON CONFLICT(key) DO NOTHING").run(
    String(HISTORY_INDEX_VERSION),
  );
  return db;
}
