import { it, expect } from 'vitest';
import {
  DownloadPolicy,
  DOWNLOAD_MAX_BYTES,
  DOWNLOAD_MAX_CONCURRENT,
  DOWNLOAD_STALL_MS,
} from '../server/download-policy';

// Spec file 01, section 20 (Download and Viewport Safeguards): concurrent active browser downloads
// across the host are capped at 4; a single download above 2 GiB (2147483648 bytes), or one that
// stalls with zero bytes transferred for 300 seconds, aborts.
it('uses the spec constants', () => {
  expect(DOWNLOAD_MAX_CONCURRENT).toBe(4);
  expect(DOWNLOAD_MAX_BYTES).toBe(2147483648);
  expect(DOWNLOAD_STALL_MS).toBe(300000);
});

it('starts four concurrent downloads and refuses the fifth until one finishes', () => {
  const policy = new DownloadPolicy();
  for (const id of ['a', 'b', 'c', 'd']) expect(policy.begin(id, 0)).toBe('started');
  expect(policy.begin('e', 0)).toBe('refused');
  expect(policy.active()).toBe(4);
  policy.finish('a');
  expect(policy.begin('e', 0)).toBe('started');
});

it('allows exactly 2 GiB and aborts one byte over', () => {
  const policy = new DownloadPolicy();
  policy.begin('big', 0);
  expect(policy.progress('big', DOWNLOAD_MAX_BYTES, 1)).toBe('ok');
  expect(policy.progress('big', DOWNLOAD_MAX_BYTES + 1, 2)).toBe('too-large');
});

it('aborts after 300000 ms with no bytes and not before', () => {
  const policy = new DownloadPolicy();
  policy.begin('quiet', 0);
  expect(policy.progress('quiet', 0, DOWNLOAD_STALL_MS - 1)).toBe('ok');
  expect(policy.progress('quiet', 0, DOWNLOAD_STALL_MS)).toBe('stalled');
});

it('resets the stall window when bytes arrive', () => {
  const policy = new DownloadPolicy();
  policy.begin('slow', 0);
  expect(policy.progress('slow', 10, 200000)).toBe('ok');
  expect(policy.progress('slow', 10, 200000 + DOWNLOAD_STALL_MS - 1)).toBe('ok');
  expect(policy.progress('slow', 10, 200000 + DOWNLOAD_STALL_MS)).toBe('stalled');
});

it('reports an unknown download without throwing', () => {
  const policy = new DownloadPolicy();
  expect(policy.progress('missing', 1, 1)).toBe('unknown');
});
