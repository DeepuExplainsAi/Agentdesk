import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { writeWithBusyRetry, classifyWriteError, StorageFullError } from '../server/busy-retry';

// Spec file 04 (Disk Full Abort, Code 13, AUD-04-024-A): a write that runs out of space halts at once with a non-retryable
// storage-full classification, and rolls back so no truncated page is left behind.
let dir: string;
let db: DatabaseSync;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-storage-full-'));
  db = new DatabaseSync(join(dir, 'full.db'));
  db.exec('CREATE TABLE blobs(body TEXT)');
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const count = () => (db.prepare('SELECT count(*) AS n FROM blobs').get() as { n: number }).n;

it('classifies code 13 and the disk-full message as storage full, and other codes as not', () => {
  expect(classifyWriteError(Object.assign(new Error('database or disk is full'), { errcode: 13 }))).toBe('storage_full');
  expect(classifyWriteError(new Error('database or disk is full'))).toBe('storage_full');
  expect(classifyWriteError(new Error('database is locked'))).toBe('busy');
  expect(classifyWriteError(new Error('boom'))).toBe('other');
});

it('halts a write that runs out of space with a non-retryable storage-full error and rolls it back', () => {
  db.exec('PRAGMA max_page_count = 4');
  const big = 'x'.repeat(20000);
  let error: unknown;
  try {
    writeWithBusyRetry(db, () => {
      for (let i = 0; i < 50; i++) db.prepare('INSERT INTO blobs VALUES (?)').run(big);
    });
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(StorageFullError);
  expect((error as StorageFullError).retryable).toBe(false);
  expect(count()).toBe(0);
  db.exec('PRAGMA max_page_count = 1073741823');
  expect((db.prepare('PRAGMA quick_check').get() as { quick_check: string }).quick_check).toBe('ok');
});
