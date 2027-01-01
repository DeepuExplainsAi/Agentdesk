// Spec file 04 (Busy Lock Contention, Code 5, AUD-04-023-A): a write transaction that meets SQLITE_BUSY retries inside the
// 5,000 ms bound, or returns a retryable busy state. A write that fails for another reason is rolled back and rethrown.
import type { DatabaseSync } from 'node:sqlite';
import { PublicError } from './public-error';

export const WRITE_BUSY_DEADLINE_MS = 5000;
const FIRST_DELAY_MS = 10;
const MAX_DELAY_MS = 200;

/** The write could not get the lock within the bound. The caller may retry later; nothing was written. */
export class BusyStateError extends Error {
  readonly retryable = true;
}

/** The write ran out of space. Not retryable: the caller shows a disk alert and stops writing. */
export class StorageFullError extends PublicError {
  readonly retryable = false;
}

/** The machine code the client uses to show the disk alert banner. */
export function storageAlertCode(error: unknown): 'storage_full' | undefined {
  return error instanceof StorageFullError ? 'storage_full' : undefined;
}

const STORAGE_FULL_TEXT = 'The disk is full; the write was stopped and nothing was saved';

/** SQLITE_CORRUPT is 11; SQLITE_IOERR is 10. Neither is retryable; both mark the session unhealthy. */
export class CorruptDatabaseError extends Error {
  readonly retryable = false;
}
export class IoError extends Error {
  readonly retryable = false;
}

export type WriteErrorClass = 'busy' | 'storage_full' | 'corrupt' | 'io' | 'other';

/** Receives the reason when a write meets corruption or an I/O failure; the caller keeps the unhealthy flag. */
export type HealthSink = { markUnhealthy: (reason: 'corrupt' | 'io') => void };

/** SQLITE_FULL is result code 13 ('database or disk is full'). */
export function classifyWriteError(error: unknown): WriteErrorClass {
  const fields = (error ?? {}) as { errcode?: unknown; message?: unknown };
  const full =
    fields.errcode === 13 ||
    (fields as { code?: unknown }).code === 'ENOSPC' ||
    (typeof fields.message === 'string' && fields.message.includes('database or disk is full'));
  if (full) return 'storage_full';
  const corrupt =
    fields.errcode === 11 || (typeof fields.message === 'string' && fields.message.includes('malformed'));
  if (corrupt) return 'corrupt';
  const io = fields.errcode === 10 || (typeof fields.message === 'string' && fields.message.includes('disk I/O error'));
  if (io) return 'io';
  return isBusyError(error) ? 'busy' : 'other';
}

/** SQLITE_BUSY is result code 5. The message check covers errors that arrive without the code. */
export function isBusyError(error: unknown): boolean {
  const fields = (error ?? {}) as { errcode?: unknown; message?: unknown };
  if (fields.errcode === 5) return true;
  return typeof fields.message === 'string' && fields.message.includes('database is locked');
}

function sleepMs(ms: number): void {
  if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function terminalFailure(error: unknown, health?: HealthSink): unknown {
  const kind = classifyWriteError(error);
  if (kind === 'storage_full') return new StorageFullError(STORAGE_FULL_TEXT);
  if (kind === 'corrupt' || kind === 'io') {
    health?.markUnhealthy(kind);
    return kind === 'corrupt'
      ? new CorruptDatabaseError('The database failed a consistency check; the write was stopped')
      : new IoError('The database could not read or write its file; the write was stopped');
  }
  return error;
}

/**
 * Runs `write` inside BEGIN IMMEDIATE and COMMIT. A busy lock is retried with a doubling delay until the deadline; past it,
 * a BusyStateError is thrown. `onBusy` runs after each busy attempt and exists so a caller can observe the wait.
 */
export function writeWithBusyRetry<T>(
  db: DatabaseSync,
  write: () => T,
  options: { deadlineMs?: number; onBusy?: () => void; health?: HealthSink } = {},
): T {
  const deadline = Date.now() + (options.deadlineMs ?? WRITE_BUSY_DEADLINE_MS);
  let delay = FIRST_DELAY_MS;
  for (;;) {
    try {
      db.exec('BEGIN IMMEDIATE');
    } catch (error) {
      const terminal = terminalFailure(error, options.health);
      if (terminal !== error) throw terminal;
      if (!isBusyError(error)) throw error;
      options.onBusy?.();
      const left = deadline - Date.now();
      if (left <= 0) throw new BusyStateError('The database is busy; retry the write');
      sleepMs(Math.min(delay, left));
      delay = Math.min(delay * 2, MAX_DELAY_MS);
      continue;
    }
    try {
      const result = write();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        db.exec('ROLLBACK');
      } catch {
        /* the transaction already ended */
      }
      throw terminalFailure(error, options.health);
    }
  }
}

/**
 * AUD-04-023-B: the error a store write surfaces. A busy lock becomes the retryable BusyStateError; storage-full, corruption
 * and I/O failures become their non-retryable classes. Any other error is returned unchanged.
 */
export function mapWriteFailure(error: unknown): unknown {
  if (isBusyError(error)) return new BusyStateError('The database is busy; retry the write');
  return terminalFailure(error);
}
