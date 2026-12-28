import { it, expect } from 'vitest';
import { COMPACTION_TIMEOUTS, compactionRetryAllowed, compactionRunExpired, compactionGraceExpired } from '../server/compaction-timeouts';

// AUD-04-053-A: compaction timeouts. Base 120000 ms; retries are allowed for 5x the base (10 min); a run ends at 10x the
// base (20 min); after a timeout a completion grace of 0.25x the base (30 s) applies.
it('names the compaction timeouts from the spec', () => {
  expect(COMPACTION_TIMEOUTS).toEqual({ baseMs: 120_000, retryHorizonMs: 600_000, maxRunMs: 1_200_000, graceMs: 30_000 });
});

it('allows a retry before the 10 minute horizon and not after', () => {
  expect(compactionRetryAllowed(599_999)).toBe(true);
  expect(compactionRetryAllowed(600_000)).toBe(false);
});

it('ends a run at 20 minutes', () => {
  expect(compactionRunExpired(1_199_999)).toBe(false);
  expect(compactionRunExpired(1_200_000)).toBe(true);
});

it('gives a timed-out run 30 seconds to complete', () => {
  expect(compactionGraceExpired({ timedOutAt: 1_000, now: 30_999 })).toBe(false);
  expect(compactionGraceExpired({ timedOutAt: 1_000, now: 31_000 })).toBe(true);
});
