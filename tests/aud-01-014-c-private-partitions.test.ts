import { it, expect } from 'vitest';
import { EphemeralPartitions } from '../server/browser-partitions';

// Spec file 01 (AUD-01-014-C): temporary private tabs share one ephemeral in-memory partition, kept
// apart from every agent context, and purged once the last tab holding it closes.
it('private tabs share one ephemeral partition that is not an agent context', () => {
  const parts = new EphemeralPartitions();
  const a = parts.open('tab-1');
  const b = parts.open('tab-2');
  expect(a).toBe(b);
  expect(a.startsWith('profile:')).toBe(false);
  expect(parts.isLive(a)).toBe(true);
});

it('keeps the partition until the last holding tab closes, then purges it', () => {
  const parts = new EphemeralPartitions();
  const key = parts.open('tab-1');
  parts.open('tab-2');
  expect(parts.close('tab-1')).toEqual({ purged: false });
  expect(parts.isLive(key)).toBe(true);
  expect(parts.close('tab-2')).toEqual({ purged: true });
  expect(parts.isLive(key)).toBe(false);
});

it('a later private tab starts a fresh partition after a purge', () => {
  const parts = new EphemeralPartitions();
  const first = parts.open('tab-1');
  parts.close('tab-1');
  expect(parts.isLive(first)).toBe(false);
  const second = parts.open('tab-9');
  expect(second).toBe(first);
  expect(parts.isLive(second)).toBe(true);
});
