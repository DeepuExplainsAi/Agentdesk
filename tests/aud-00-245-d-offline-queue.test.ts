import { it, expect } from 'vitest';
import { OfflineQueue } from '../server/phone-link-guard';

// Spec file 00 row 664 (AUD-00-245-D): offline queue with a flush timer. Messages written while the phone is offline wait in
// order. The capacity and flush interval are required inputs: the spec names neither, so none is assumed here.
it('capacity and flush interval are required positive integers', () => {
  expect(() => new OfflineQueue({ capacity: 0, flushIntervalMs: 1000 })).toThrow(/capacity/);
  expect(() => new OfflineQueue({ capacity: 5, flushIntervalMs: 0 })).toThrow(/interval/);
  expect(() => new OfflineQueue({ capacity: 2.5, flushIntervalMs: 1000 })).toThrow(/capacity/);
});

it('a full queue drops the oldest message first and reports the drop', () => {
  const q = new OfflineQueue({ capacity: 2, flushIntervalMs: 1000 });
  expect(q.enqueue('a')).toBe(0);
  expect(q.enqueue('b')).toBe(0);
  expect(q.enqueue('c')).toBe(1);
  expect(q.pending()).toEqual(['b', 'c']);
});

it('flush sends in order and stops at the first failure, keeping the rest queued', async () => {
  const q = new OfflineQueue({ capacity: 10, flushIntervalMs: 1000 });
  ['a', 'b', 'c', 'd'].forEach((m) => q.enqueue(m));
  const sent: string[] = [];
  const send = async (m: string) => {
    if (m === 'c') throw new Error('offline');
    sent.push(m);
  };
  const result = await q.flush(send);
  expect(sent).toEqual(['a', 'b']);
  expect(result).toEqual({ sent: 2, remaining: 2 });
  expect(q.pending()).toEqual(['c', 'd']);
});

it('the flush timer runs flush on each interval and stops when cancelled', async () => {
  const q = new OfflineQueue({ capacity: 10, flushIntervalMs: 500 });
  q.enqueue('x');
  const ticks: Array<() => void> = [];
  const cleared: unknown[] = [];
  const sent: string[] = [];
  const stop = q.startFlushTimer(
    async (m) => void sent.push(m),
    (fn, ms) => {
      expect(ms).toBe(500);
      ticks.push(fn);
      return ticks.length as unknown as ReturnType<typeof setInterval>;
    },
    (handle) => cleared.push(handle),
  );
  ticks[0]();
  await new Promise((r) => setImmediate(r));
  expect(sent).toEqual(['x']);
  stop();
  expect(cleared).toEqual([1]);
});
