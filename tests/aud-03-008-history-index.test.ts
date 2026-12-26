import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openHistoryIndex, HISTORY_INDEX_VERSION } from '../server/history-index';

// Spec file 03 row "Provider History Index DB" (AUD-03-008): one index database per thread with
// Log Entries, Selected Sequences, Index Metadata and Turn Boundaries.
it('creates the per-thread index file with the four tables and a version stamp', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-index-'));
  try {
    const idx = openHistoryIndex(dir, 'thread-1');
    try {
      expect(existsSync(join(dir, 'history-index', 'thread-1.db'))).toBe(true);
      const names = idx.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r: any) => r.name);
      expect(names).toEqual(expect.arrayContaining(['log_entries', 'selected_sequences', 'index_metadata', 'turn_boundaries']));
      const meta = idx.prepare("SELECT value FROM index_metadata WHERE key='version'").get() as { value: string };
      expect(meta.value).toBe(String(HISTORY_INDEX_VERSION));
    } finally {
      idx.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('log entries carry the byte range, the uuid links and the flags from the spec row', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-entries-'));
  try {
    const idx = openHistoryIndex(dir, 'thread-1');
    try {
      idx.prepare(
        'INSERT INTO log_entries(seq, uuid, byte_offset, byte_length, parent_uuid, tool_use_parent_uuid, agent_parent_uuid, is_sidechain, is_meta, compaction_metadata, is_user_visible) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      ).run(1, 'u1', 0, 120, null, null, null, 0, 0, null, 1);
      expect(() =>
        idx.prepare(
          'INSERT INTO log_entries(seq, uuid, byte_offset, byte_length, is_sidechain, is_meta, is_user_visible) VALUES (?,?,?,?,?,?,?)',
        ).run(2, 'u1', 120, 10, 0, 0, 1),
      ).toThrow();
      expect(() =>
        idx.prepare(
          'INSERT INTO log_entries(seq, uuid, byte_offset, byte_length, is_sidechain, is_meta, is_user_visible) VALUES (?,?,?,?,?,?,?)',
        ).run(3, 'u3', 120, 10, 2, 0, 1),
      ).toThrow();
      const row = idx.prepare('SELECT byte_offset, byte_length FROM log_entries WHERE uuid = ?').get('u1') as { byte_offset: number; byte_length: number };
      expect(row).toEqual({ byte_offset: 0, byte_length: 120 });
    } finally {
      idx.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('turn boundaries are keyed by turn id, and selected sequences are a set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-turns-'));
  try {
    const idx = openHistoryIndex(dir, 'thread-1');
    try {
      const turns = idx.prepare('INSERT INTO turn_boundaries(turn_id, start_seq, end_seq, timestamp, final_answer_uuid) VALUES (?,?,?,?,?)');
      turns.run('turn-1', 1, 9, '2026-01-01T00:00:00Z', 'u9');
      expect(() => turns.run('turn-1', 10, 12, '2026-01-01T00:01:00Z', 'u12')).toThrow();
      expect(() => turns.run('turn-2', 12, 10, '2026-01-01T00:01:00Z', 'u12')).toThrow();
      const sel = idx.prepare('INSERT INTO selected_sequences(seq) VALUES (?)');
      sel.run(4);
      expect(() => sel.run(4)).toThrow();
    } finally {
      idx.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('index metadata holds key-value pairs and survives a reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-meta-'));
  try {
    let idx = openHistoryIndex(dir, 'thread-1');
    idx.prepare("INSERT INTO index_metadata(key, value) VALUES ('last-indexed-byte', '512') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
    idx.close();
    idx = openHistoryIndex(dir, 'thread-1');
    try {
      const row = idx.prepare("SELECT value FROM index_metadata WHERE key='last-indexed-byte'").get() as { value: string };
      expect(row.value).toBe('512');
    } finally {
      idx.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a thread id that is not a plain name is refused, so the index stays inside its folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-history-name-'));
  try {
    expect(() => openHistoryIndex(dir, '../escape')).toThrow();
    expect(() => openHistoryIndex(dir, '')).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
