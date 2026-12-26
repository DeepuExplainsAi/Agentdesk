import { it, expect } from 'vitest';
import { ByteBudget, VIEWER_REQUEST_CAP, VIEWER_SIGNAL_CAP, VIEWER_ASSET_CAP, CLIPBOARD_PASTE_CAP } from '../server/byte-budget';

// Spec file 01, section 6.1 rows 2 and 5: byte budgets. Viewer loopback proxy: 2 MiB request cap, 1 MiB pending
// signals, 32 MiB cached viewer assets. Remote screen proxy: 1 MiB clipboard paste.
it('uses the spec byte caps', () => {
  expect(VIEWER_REQUEST_CAP).toBe(2 * 1024 * 1024);
  expect(VIEWER_SIGNAL_CAP).toBe(1024 * 1024);
  expect(VIEWER_ASSET_CAP).toBe(32 * 1024 * 1024);
  expect(CLIPBOARD_PASTE_CAP).toBe(1024 * 1024);
});

it('reserves bytes up to the cap and refuses the next reservation', () => {
  const b = new ByteBudget(100);
  expect(b.reserve(60)).toBe(true);
  expect(b.reserve(40)).toBe(true);
  expect(b.reserve(1)).toBe(false);
  expect(b.used).toBe(100);
});

it('releasing bytes frees room', () => {
  const b = new ByteBudget(100);
  b.reserve(100);
  b.release(30);
  expect(b.reserve(30)).toBe(true);
  expect(b.used).toBe(100);
});

it('refuses a negative or non-integer size', () => {
  const b = new ByteBudget(100);
  expect(() => b.reserve(-1)).toThrow(/bytes/i);
  expect(() => b.reserve(1.5)).toThrow(/bytes/i);
});

it('release never drops below zero', () => {
  const b = new ByteBudget(100);
  b.reserve(10);
  b.release(50);
  expect(b.used).toBe(0);
});
