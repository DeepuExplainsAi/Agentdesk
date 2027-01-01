import { it, expect } from 'vitest';
import { STATEMENT_DEADLINE_MS, BUSY_WAIT_MS, QUEUE_WAIT_MS, CHILD_START_DEADLINE_MS, restartBackoffMs, deadlinePassed } from '../server/execution-timing';

// Spec file 01, section 6 row (AUD-01-047): 5,000 ms statement deadline, 2,000 ms busy wait, 20,000 ms queue wait,
// 15,000 ms child start deadline, and exponential child crash restart backoff from 30,000 ms up to 300,000 ms.
// Decision: a deadline is passed only strictly after its limit.
it('uses the spec values', () => {
  expect(STATEMENT_DEADLINE_MS).toBe(5000);
  expect(BUSY_WAIT_MS).toBe(2000);
  expect(QUEUE_WAIT_MS).toBe(20000);
  expect(CHILD_START_DEADLINE_MS).toBe(15000);
});

it('doubles the restart backoff from 30 s and caps it at 300 s', () => {
  expect(restartBackoffMs(1)).toBe(30000);
  expect(restartBackoffMs(2)).toBe(60000);
  expect(restartBackoffMs(3)).toBe(120000);
  expect(restartBackoffMs(4)).toBe(240000);
  expect(restartBackoffMs(5)).toBe(300000);
  expect(restartBackoffMs(20)).toBe(300000);
});

it('refuses a restart attempt below 1', () => {
  expect(() => restartBackoffMs(0)).toThrow();
});

it('a deadline is passed only strictly after its limit', () => {
  expect(deadlinePassed(0, STATEMENT_DEADLINE_MS, STATEMENT_DEADLINE_MS)).toBe(false);
  expect(deadlinePassed(0, STATEMENT_DEADLINE_MS + 1, STATEMENT_DEADLINE_MS)).toBe(true);
});
