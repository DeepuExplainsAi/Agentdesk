import { it, expect } from 'vitest';
import { routineSleepMs, ROUTINE_MAX_SLEEP_MS, ROUTINE_MIN_REFIRE_GAP_MS } from '../server/routine-sleep-clamp';

// Spec file 01 row 273 (AUD-01-088): the routine timer schedules the earliest due time, with sleep steps clamped
// at a maximum of 60 seconds and a 2,000 ms minimum gap between refires of the same routine.
it('sleeps until the earliest due time, clamped at 60 seconds', () => {
  expect(ROUTINE_MAX_SLEEP_MS).toBe(60000);
  expect(routineSleepMs({ now: 0, nextDueAt: 5000 })).toBe(5000);
  expect(routineSleepMs({ now: 0, nextDueAt: 600000 })).toBe(60000);
  expect(routineSleepMs({ now: 0, nextDueAt: null })).toBe(60000);
});

it('never sleeps a negative time for a routine already due', () => {
  expect(routineSleepMs({ now: 10000, nextDueAt: 4000 })).toBe(0);
});

it('keeps at least 2,000 ms between refires of the same routine', () => {
  expect(ROUTINE_MIN_REFIRE_GAP_MS).toBe(2000);
  expect(routineSleepMs({ now: 10000, nextDueAt: 10000, lastFiredAt: 9500 })).toBe(1500);
  expect(routineSleepMs({ now: 10000, nextDueAt: 10000, lastFiredAt: 1000 })).toBe(0);
});
