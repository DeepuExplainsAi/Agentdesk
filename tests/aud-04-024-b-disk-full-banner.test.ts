import { it, expect } from 'vitest';
import { StorageFullError, BusyStateError, mapWriteFailure, storageAlertCode } from '../server/busy-retry';
import { publicMessage } from '../server/public-error';

// Spec file 04 (AUD-04-024-B): a disk-full write is not retryable, and the user sees the disk alert text
// (not the generic failure text) with a machine code the client uses to show the banner.
it('a storage-full error keeps its user-facing text and is not retryable', () => {
  const error = new StorageFullError('The disk is full; the write was stopped and nothing was saved');
  expect(publicMessage(error)).toMatch(/disk is full/);
  expect(error.retryable).toBe(false);
  expect(error instanceof BusyStateError).toBe(false);
});

it('the response carries the storage_full code for a disk-full error only', () => {
  expect(storageAlertCode(new StorageFullError('full'))).toBe('storage_full');
  expect(storageAlertCode(new BusyStateError('busy'))).toBeUndefined();
  expect(storageAlertCode(new Error('other'))).toBeUndefined();
});

it('a write that fails with a full disk maps to the storage-full error with the code', () => {
  const enospc = Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
  const mapped = mapWriteFailure(enospc);
  expect(mapped).toBeInstanceOf(StorageFullError);
  expect(storageAlertCode(mapped)).toBe('storage_full');
});
