import { it, expect } from 'vitest';
import { LruCache, MAIL_CACHE, snapshotDue, prefetchTargets, ramWithinCap } from '../server/mail-cache';

// AUD-01-105-A: mail sync cache. Bounded LRU caches hold 5000 message headers, 120 messages and 400 threads. Threads
// cap at 48 MB RAM. The disk snapshot is saved after a 5 s debounce (24 MB cap). The top 20 threads are prefetched.
it('names the cache limits', () => {
  expect(MAIL_CACHE).toEqual({
    maxHeaders: 5_000,
    maxMessages: 120,
    maxThreads: 400,
    ramCapBytes: 48 * 1024 * 1024,
    diskSnapshotCapBytes: 24 * 1024 * 1024,
    snapshotDebounceMs: 5_000,
    prefetchThreads: 20,
  });
});

it('an LRU evicts the least recently used entry at its limit', () => {
  const lru = new LruCache<string, number>(2);
  lru.set('a', 1);
  lru.set('b', 2);
  expect(lru.get('a')).toBe(1); // a is now most recent
  lru.set('c', 3); // evicts b
  expect(lru.get('b')).toBeUndefined();
  expect(lru.get('a')).toBe(1);
  expect(lru.get('c')).toBe(3);
  expect(lru.size).toBe(2);
});

it('saves the snapshot only after 5 s without a change', () => {
  expect(snapshotDue({ dirty: true, lastChangeAt: 1_000 }, 5_999)).toBe(false);
  expect(snapshotDue({ dirty: true, lastChangeAt: 1_000 }, 6_000)).toBe(true);
  expect(snapshotDue({ dirty: false, lastChangeAt: 1_000 }, 60_000)).toBe(false);
});

it('prefetches the top 20 threads and keeps the RAM cache within 48 MB', () => {
  const threads = Array.from({ length: 30 }, (_, i) => 't' + i);
  expect(prefetchTargets(threads)).toEqual(threads.slice(0, 20));
  expect(ramWithinCap(48 * 1024 * 1024)).toBe(true);
  expect(ramWithinCap(48 * 1024 * 1024 + 1)).toBe(false);
});
