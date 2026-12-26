import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { writeWithBusyRetry, classifyWriteError, CorruptDatabaseError, IoError } from '../server/busy-retry';

// Spec file 04 (Database Corruption and Input-Output Errors, Code 11 and I/O Errors, AUD-04-026-A): a corrupt-database
// (code 11) or disk I/O (code 10) error is non-retryable, rolls the write back, and marks the session unhealthy.
let dir: string;
let db: DatabaseSync;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-corrupt-io-'));
  db = new DatabaseSync(join(dir, 'damaged.db'));
  db.exec('CREATE TABLE notes(body TEXT)');
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const count = () => (db.prepare('SELECT count(*) AS n FROM notes').get() as { n: number }).n;

it('classifies code 11 as corrupt and code 10 as I/O, and leaves other codes alone', () => {
  expect(classifyWriteError(Object.assign(new Error('database disk image is malformed'), { errcode: 11 }))).toBe('corrupt');
  expect(classifyWriteError(Object.assign(new Error('disk I/O error'), { errcode: 10 }))).toBe('io');
  expect(classifyWriteError(Object.assign(new Error('constraint failed'), { errcode: 19 }))).toBe('other');
});

it('stops a corrupt write as non-retryable, rolls it back, and marks the session unhealthy', () => {
  const reasons: string[] = [];
  const health = { markUnhealthy: (reason: string) => reasons.push(reason) };
  let error: unknown;
  try {
    writeWithBusyRetry(
      db,
      () => {
        db.exec("INSERT INTO notes VALUES ('half')");
        throw Object.assign(new Error('database disk image is malformed'), { errcode: 11 });
      },
      { health },
    );
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(CorruptDatabaseError);
  expect((error as CorruptDatabaseError).retryable).toBe(false);
  expect(reasons).toEqual(['corrupt']);
  expect(count()).toBe(0);
});

it('stops an I/O failure as non-retryable and marks the session unhealthy', () => {
  const reasons: string[] = [];
  let error: unknown;
  try {
    writeWithBusyRetry(
      db,
      () => {
        throw Object.assign(new Error('disk I/O error'), { errcode: 10 });
      },
      { health: { markUnhealthy: (reason: string) => reasons.push(reason) } },
    );
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(IoError);
  expect((error as IoError).retryable).toBe(false);
  expect(reasons).toEqual(['io']);
});
