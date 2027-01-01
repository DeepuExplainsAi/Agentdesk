import { it, expect } from 'vitest';
import { HourlyRunLimiter } from '../server/automation-run-limit';

// Spec file 03 row 196 (AUD-03-103), slice B: automated HTTP server hourly run limit, per agent. A sliding one-hour window
// counts the runs of each agent; a run beyond the cap is refused until the oldest run leaves the window. The cap is a
// required positive integer: the spec names the value only as a selector, so none is assumed here.
const HOUR = 3_600_000;

it('the cap is a required positive integer', () => {
  expect(() => new HourlyRunLimiter({ maxRunsPerHour: 0 })).toThrow(/cap/);
  expect(() => new HourlyRunLimiter({ maxRunsPerHour: 1.5 })).toThrow(/cap/);
});

it('an agent may run up to the cap in an hour and no more', () => {
  const limiter = new HourlyRunLimiter({ maxRunsPerHour: 2 });
  expect(limiter.tryRun('ada', 0)).toBe(true);
  expect(limiter.tryRun('ada', 1000)).toBe(true);
  expect(limiter.tryRun('ada', 2000)).toBe(false);
});

it('a run is allowed again once the oldest run is an hour old', () => {
  const limiter = new HourlyRunLimiter({ maxRunsPerHour: 2 });
  limiter.tryRun('ada', 0);
  limiter.tryRun('ada', 1000);
  expect(limiter.tryRun('ada', HOUR - 1)).toBe(false);
  expect(limiter.tryRun('ada', HOUR)).toBe(true);
  expect(limiter.tryRun('ada', HOUR + 1000)).toBe(true);
  expect(limiter.tryRun('ada', HOUR + 2000)).toBe(false);
});

it('the window is per agent: one agent at the cap does not block another', () => {
  const limiter = new HourlyRunLimiter({ maxRunsPerHour: 1 });
  expect(limiter.tryRun('ada', 0)).toBe(true);
  expect(limiter.tryRun('ada', 1)).toBe(false);
  expect(limiter.tryRun('ben', 1)).toBe(true);
  expect(limiter.remaining('ada', 1)).toBe(0);
  expect(limiter.remaining('ben', 1)).toBe(0);
  expect(limiter.remaining('cy', 1)).toBe(1);
});
