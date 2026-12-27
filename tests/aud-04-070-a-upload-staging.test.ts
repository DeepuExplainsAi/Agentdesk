import { it, expect } from 'vitest';
import {
  UploadStagingPool,
  MAX_INPUTS_PER_TAB,
  MAX_TAB_BYTES,
  MAX_TOTAL_BYTES,
  MAX_FILE_BYTES,
  SETTLE_MS,
} from '../server/upload-staging';

// AUD-04-070-A: browser upload staging quotas. 10 active file inputs per tab, 250 MB per tab, 500 MB across all
// tabs, 100 MB per file, and a 5000 ms modification settle delay before a staged file is reused.
const MB = 1024 * 1024;

it('the spec constants match the quotas', () => {
  expect(MAX_INPUTS_PER_TAB).toBe(10);
  expect(MAX_TAB_BYTES).toBe(250 * MB);
  expect(MAX_TOTAL_BYTES).toBe(500 * MB);
  expect(MAX_FILE_BYTES).toBe(100 * MB);
  expect(SETTLE_MS).toBe(5000);
});

it('refuses a file over 100 MB', () => {
  const pool = new UploadStagingPool();
  expect(pool.stage({ tabId: 't1', inputId: 'i1', size: MAX_FILE_BYTES + 1, mtimeMs: 0, now: 0 })).toEqual({
    ok: false,
    code: 'file_too_large',
  });
  expect(pool.stage({ tabId: 't1', inputId: 'i1', size: MAX_FILE_BYTES, mtimeMs: 0, now: 0 }).ok).toBe(true);
});

it('caps active file inputs at 10 per tab, and replacing an input does not count twice', () => {
  const pool = new UploadStagingPool();
  for (let i = 0; i < MAX_INPUTS_PER_TAB; i++) {
    expect(pool.stage({ tabId: 't1', inputId: `i${i}`, size: 1, mtimeMs: 0, now: 0 }).ok).toBe(true);
  }
  expect(pool.stage({ tabId: 't1', inputId: 'extra', size: 1, mtimeMs: 0, now: 0 })).toEqual({
    ok: false,
    code: 'too_many_inputs',
  });
  expect(pool.stage({ tabId: 't1', inputId: 'i0', size: 2, mtimeMs: 0, now: 0 }).ok).toBe(true);
});

it('caps bytes at 250 MB per tab and 500 MB across tabs', () => {
  const pool = new UploadStagingPool();
  expect(pool.stage({ tabId: 't1', inputId: 'a', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
  expect(pool.stage({ tabId: 't1', inputId: 'b', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
  expect(pool.stage({ tabId: 't1', inputId: 'c', size: 60 * MB, mtimeMs: 0, now: 0 })).toEqual({
    ok: false,
    code: 'tab_quota',
  });
  expect(pool.stage({ tabId: 't2', inputId: 'a', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
  expect(pool.stage({ tabId: 't2', inputId: 'b', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
  expect(pool.stage({ tabId: 't3', inputId: 'a', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
  expect(pool.stage({ tabId: 't3', inputId: 'b', size: 100 * MB, mtimeMs: 0, now: 0 })).toEqual({
    ok: false,
    code: 'total_quota',
  });
});

it('a staged file is not reusable until 5000 ms after its last modification', () => {
  const pool = new UploadStagingPool();
  pool.stage({ tabId: 't1', inputId: 'i1', size: 10, mtimeMs: 1000, now: 1000 });
  expect(pool.reuse('t1', 'i1', 1000 + SETTLE_MS - 1)).toEqual({ ok: false, code: 'settling', retryAfterMs: 1 });
  expect(pool.reuse('t1', 'i1', 1000 + SETTLE_MS)).toEqual({ ok: true });
  expect(pool.reuse('t1', 'missing', 99999)).toEqual({ ok: false, code: 'not_staged' });
});

it('closing a tab frees its bytes and inputs', () => {
  const pool = new UploadStagingPool();
  pool.stage({ tabId: 't1', inputId: 'a', size: 100 * MB, mtimeMs: 0, now: 0 });
  pool.stage({ tabId: 't1', inputId: 'b', size: 100 * MB, mtimeMs: 0, now: 0 });
  expect(pool.stage({ tabId: 't1', inputId: 'c', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(false);
  pool.closeTab('t1');
  expect(pool.stage({ tabId: 't1', inputId: 'c', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
  expect(pool.stage({ tabId: 't1', inputId: 'd', size: 100 * MB, mtimeMs: 0, now: 0 }).ok).toBe(true);
});
