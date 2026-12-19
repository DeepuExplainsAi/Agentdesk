import { it, expect } from 'vitest';
import { DownloadPolicy } from '../server/download-policy';
import { DOWNLOAD_MAX_CONCURRENT, DOWNLOAD_MAX_BYTES, DOWNLOAD_STALL_MS } from '../server/download-policy';

// Spec file 04, row 156 (browser caps): downloads 4 concurrent, 2 GB maximum, 300000 ms stall. Each at the cap and
// one over. Live transfer is not run here; this is the policy the download handler applies.
it('spec values', () => {
  expect(DOWNLOAD_MAX_CONCURRENT).toBe(4);
  expect(DOWNLOAD_MAX_BYTES).toBe(2 * 1024 * 1024 * 1024);
  expect(DOWNLOAD_STALL_MS).toBe(300000);
});

it('4 concurrent is allowed; the fifth is refused', () => {
  const p = new DownloadPolicy();
  for (const id of ['1', '2', '3', '4']) expect(p.begin(id, 0)).toBe('started');
  expect(p.begin('5', 0)).toBe('refused');
});

it('2 GB exactly is allowed; one byte more is too large', () => {
  const p = new DownloadPolicy();
  p.begin('f', 0);
  expect(p.progress('f', DOWNLOAD_MAX_BYTES, 1)).toBe('ok');
  expect(p.progress('f', DOWNLOAD_MAX_BYTES + 1, 2)).toBe('too-large');
});

it('stall at 300000 ms with no bytes; 299999 ms is not a stall', () => {
  const p = new DownloadPolicy();
  p.begin('q', 0);
  expect(p.progress('q', 0, DOWNLOAD_STALL_MS - 1)).toBe('ok');
  expect(p.progress('q', 0, DOWNLOAD_STALL_MS)).toBe('stalled');
});
