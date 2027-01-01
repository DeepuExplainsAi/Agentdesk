import { it, expect } from 'vitest';
import { RecoverableHandle, isLostHandleError } from '../server/lost-handle';

// Spec file 04 (Read-Only and Lost File Access Recovery, Code 8 and Rollback Code 776, AUD-04-025-A): a read that meets a
// lost handle (SQLITE_READONLY 8 or SQLITE_READONLY_ROLLBACK 776) reopens the read handle and retries the read once.
// A second failure is returned to the caller; any other error is not retried.
const lost = (code: number) => Object.assign(new Error('lost handle'), { errcode: code });
const fakeHandle = (id: number) => ({ id, close: () => undefined }) as any;

it('classifies codes 8 and 776 as lost handles and nothing else', () => {
  expect(isLostHandleError(lost(8))).toBe(true);
  expect(isLostHandleError(lost(776))).toBe(true);
  expect(isLostHandleError(lost(5))).toBe(false);
});

it('reopens the read handle once and returns the retried result', () => {
  let opened = 0;
  const handle = new RecoverableHandle(() => fakeHandle(++opened));
  let calls = 0;
  const result = handle.read((db: any) => {
    calls++;
    if (calls === 1) throw lost(776);
    return `read on handle ${db.id}`;
  });
  expect(result).toBe('read on handle 2');
  expect(opened).toBe(2);
  expect(calls).toBe(2);
});

it('does not retry a second time after the reopen fails', () => {
  let opened = 0;
  const handle = new RecoverableHandle(() => fakeHandle(++opened));
  expect(() =>
    handle.read(() => {
      throw lost(8);
    }),
  ).toThrow('lost handle');
  expect(opened).toBe(2);
});

it('does not reopen for an error that is not a lost handle', () => {
  let opened = 0;
  const handle = new RecoverableHandle(() => fakeHandle(++opened));
  expect(() =>
    handle.read(() => {
      throw lost(19);
    }),
  ).toThrow('lost handle');
  expect(opened).toBe(1);
});
