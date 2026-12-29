import { it, expect } from 'vitest';
import { DICTATION_TIMING, endOfUtterance, finalCommitExpired } from '../server/dictation-timers';

// AUD-01-103-A: cloud dictation timers. Connect and idle limits 15 s; final commit wait 10 s; an utterance ends after
// 1500 ms of quiet.
it('names the dictation timings', () => {
  expect(DICTATION_TIMING).toEqual({ connectMs: 15_000, idleMs: 15_000, finalCommitMs: 10_000, quietEndMs: 1_500 });
});

it('ends an utterance after 1500 ms of quiet', () => {
  expect(endOfUtterance(1_000, 2_499)).toBe(false);
  expect(endOfUtterance(1_000, 2_500)).toBe(true);
});

it('stops waiting for the final commit after 10 s', () => {
  expect(finalCommitExpired(0, 9_999)).toBe(false);
  expect(finalCommitExpired(0, 10_000)).toBe(true);
});
