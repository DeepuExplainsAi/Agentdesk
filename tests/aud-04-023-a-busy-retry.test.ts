import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { writeWithBusyRetry, isBusyError, BusyStateError, WRITE_BUSY_DEADLINE_MS } from '../server/busy-retry';

// Spec file 04 (Busy Lock Contention, Code 5, AUD-04-023-A): a write that meets SQLITE_BUSY either retries inside the
// 5,000 ms bound or returns a retryable busy state; a failed write leaves no partial rows and the database stays intact.
let dir: string;
let path: string;
let holder: DatabaseSync;
let writer: DatabaseSync;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-busy-retry-'));
  path = join(dir, 'busy.db');
  writer = new DatabaseSync(path);
  writer.exec('PRAGMA busy_timeout = 0; CREATE TABLE rows(x INTEGER)');
  holder = new DatabaseSync(path);
  holder.exec('PRAGMA busy_timeout = 0');
});
afterEach(() => {
  try {
    holder.close();
  } catch {
    /* already closed */
  }
  writer.close();
  rmSync(dir, { recursive: true, force: true });
});

const count = () => (writer.prepare('SELECT count(*) AS n FROM rows').get() as { n: number }).n;

it('declares the 5,000 ms write busy bound', () => {
  expect(WRITE_BUSY_DEADLINE_MS).toBe(5000);
});

it('retries a busy write and commits once the other connection releases the lock', () => {
  holder.exec('BEGIN IMMEDIATE');
  const result = writeWithBusyRetry(writer, () => writer.exec('INSERT INTO rows VALUES (1)'), {
    onBusy: () => {
      if (holder.isTransaction) holder.exec('COMMIT');
    },
  });
  expect(result).toBeUndefined();
  expect(count()).toBe(1);
});

it('returns a retryable busy state when the lock is held past the bound, with no partial write', () => {
  holder.exec('BEGIN IMMEDIATE');
  let error: unknown;
  try {
    writeWithBusyRetry(writer, () => writer.exec('INSERT INTO rows VALUES (2)'), { deadlineMs: 200 });
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(BusyStateError);
  expect((error as BusyStateError).retryable).toBe(true);
  holder.exec('COMMIT');
  expect(count()).toBe(0);
  expect((writer.prepare('PRAGMA quick_check').get() as { quick_check: string }).quick_check).toBe('ok');
});

it('rolls back a write that fails for another reason and rethrows it', () => {
  expect(() =>
    writeWithBusyRetry(writer, () => {
      writer.exec('INSERT INTO rows VALUES (3)');
      throw new Error('validation failed');
    }),
  ).toThrow('validation failed');
  expect(count()).toBe(0);
});

it('classifies the SQLite busy code 5 and nothing else as busy', () => {
  expect(isBusyError(Object.assign(new Error('database is locked'), { errcode: 5 }))).toBe(true);
  expect(isBusyError(new Error('database is locked'))).toBe(true);
  expect(isBusyError(Object.assign(new Error('constraint failed'), { errcode: 19 }))).toBe(false);
  expect(isBusyError(new Error('boom'))).toBe(false);
});
