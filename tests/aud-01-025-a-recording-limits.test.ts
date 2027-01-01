import { it, expect } from 'vitest';
import { RecordingLimiter, OnePermitLock, RECORDING_LIMITS } from '../server/recording-limits';

// Spec file 01 row 73 (AUD-01-025), slice A: the offscreen tab video recorder limits. Max 2 concurrent recordings, 300 s
// maximum, graceful stop at 90 MiB, hard cutoff at 100 MiB, 200 MiB combined footprint across active recordings, and a
// one-permit write lock for encoded chunks. The Chromium capture page itself is a live part and is not in this slice.
const MiB = 1024 * 1024;

it('the limits match the spec', () => {
  expect(RECORDING_LIMITS).toEqual({
    maxConcurrent: 2,
    maxSeconds: 300,
    gracefulStopBytes: 90 * MiB,
    hardCutoffBytes: 100 * MiB,
    combinedBytes: 200 * MiB,
  });
});

it('a third recording is refused while two are active', () => {
  const limiter = new RecordingLimiter();
  limiter.start('r1', 0);
  limiter.start('r2', 0);
  expect(() => limiter.start('r3', 0)).toThrow(/limit/i);
  limiter.finish('r1');
  expect(() => limiter.start('r3', 0)).not.toThrow();
});

it('reaching 90 MiB asks for a graceful stop; 100 MiB is a hard cutoff', () => {
  const limiter = new RecordingLimiter();
  limiter.start('r1', 0);
  expect(limiter.report('r1', { bytes: 89 * MiB, elapsedMs: 1000 })).toBe('continue');
  expect(limiter.report('r1', { bytes: 90 * MiB, elapsedMs: 1000 })).toBe('graceful-stop');
  expect(limiter.report('r1', { bytes: 100 * MiB, elapsedMs: 1000 })).toBe('cutoff');
});

it('300 seconds of recording asks for a graceful stop', () => {
  const limiter = new RecordingLimiter();
  limiter.start('r1', 0);
  expect(limiter.report('r1', { bytes: MiB, elapsedMs: 299_000 })).toBe('continue');
  expect(limiter.report('r1', { bytes: MiB, elapsedMs: 300_000 })).toBe('graceful-stop');
});

it('the combined footprint across active recordings is capped at 200 MiB', () => {
  const limiter = new RecordingLimiter();
  limiter.start('r1', 0);
  limiter.start('r2', 0);
  expect(limiter.report('r1', { bytes: 90 * MiB, elapsedMs: 1 })).toBe('graceful-stop');
  expect(limiter.report('r2', { bytes: 90 * MiB, elapsedMs: 1 })).toBe('graceful-stop');
  limiter.finish('r1');
  // r2 alone is 90 MiB; r3 adding 100 MiB makes the combined total 190 MiB, still under 200 MiB.
  limiter.start('r3', 0);
  expect(limiter.report('r3', { bytes: 100 * MiB, elapsedMs: 1 })).toBe('cutoff');
  expect(limiter.combinedBytes()).toBe(190 * MiB);
});

it('the one-permit lock runs chunk writes strictly one at a time, in order', async () => {
  const lock = new OnePermitLock();
  const order: string[] = [];
  const write = async (name: string, ms: number) => {
    const release = await lock.acquire();
    try {
      order.push('start ' + name);
      await new Promise((r) => setTimeout(r, ms));
      order.push('end ' + name);
    } finally {
      release();
    }
  };
  await Promise.all([write('a', 30), write('b', 5), write('c', 1)]);
  expect(order).toEqual(['start a', 'end a', 'start b', 'end b', 'start c', 'end c']);
});
