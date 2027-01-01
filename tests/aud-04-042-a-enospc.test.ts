import { it, expect } from 'vitest';
import { writeWithBusyRetry, classifyWriteError, StorageFullError } from '../server/busy-retry';

// Spec file 04 (Storage Exhaustion, AUD-04-042-A): a file system out-of-space error (ENOSPC) is the same storage-full class
// as SQLite's disk-full code: non-retryable, rolled back, and reported as StorageFullError.
const enospc = () => Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });

it('classifies ENOSPC as storage full', () => {
  expect(classifyWriteError(enospc())).toBe('storage_full');
});

it('a write that hits ENOSPC stops with the non-retryable storage-full error', () => {
  const fakeDb = { exec: () => undefined } as any;
  let error: unknown;
  try {
    writeWithBusyRetry(fakeDb, () => {
      throw enospc();
    });
  } catch (err) {
    error = err;
  }
  expect(error).toBeInstanceOf(StorageFullError);
  expect((error as StorageFullError).retryable).toBe(false);
});
