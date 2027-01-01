import { it, expect } from 'vitest';
import { timerSleepMs, flowLinkAllowed, projectRunWindow, ROUTINE_TIMER } from '../server/routine-timer';

// Spec file 01 row 88 (AUD-01-088): the routine timer sleeps to the earliest due time, clamped to at most 60 s,
// with a 2,000 ms minimum refire gap. Flow links connect different agents (from != to). Upcoming runs are projected
// over a 7-day rolling window, at most 400 runs.
const DAY = 24 * 60 * 60 * 1000;
it('the timer limits match the spec', () => {
  expect(ROUTINE_TIMER).toEqual({ maxSleepMs: 60000, minRefireMs: 2000, windowMs: 7 * DAY, maxProjectedRuns: 400 });
});

it('the sleep is the time to the next due run, clamped to 2 s to 60 s', () => {
  expect(timerSleepMs(null, 0)).toBe(60000);
  expect(timerSleepMs(10000, 0)).toBe(10000);
  expect(timerSleepMs(3600000, 0)).toBe(60000);
  expect(timerSleepMs(0, 0)).toBe(2000);
  expect(timerSleepMs(500, 0)).toBe(2000);
});

it('a flow link must point to a different agent', () => {
  expect(flowLinkAllowed('ada', 'bob')).toBe(true);
  expect(flowLinkAllowed('ada', 'ada')).toBe(false);
});

it('projected runs are those inside the 7-day window, at most 400', () => {
  const now = 1000;
  const times = [now - 5, now, now + DAY, now + 7 * DAY, now + 8 * DAY];
  expect(projectRunWindow(times, now)).toEqual([now, now + DAY]);
  const many = Array.from({ length: 500 }, (_, i) => now + i);
  expect(projectRunWindow(many, now)).toHaveLength(400);
});
