import { it, expect } from 'vitest';
import {
  sessionBusyBackoffMs,
  resumeRetryAllowed,
  STOPPED_TURN_RECHECK_MS,
  coldStartGraceExpired,
  COLD_START_GRACE_MS,
} from '../server/turn-backoff';

// Spec file 01, section 7.2 "Transient Recovery Loops": session-busy errors back off exponentially from 15 s to
// 120 s; session resume retries up to 3 times; stopped turns recheck every 5 s; cold provider starts get a 5-minute
// grace window.
it('session-busy backoff doubles from 15 s and caps at 120 s', () => {
  expect([1, 2, 3, 4, 5, 6].map(sessionBusyBackoffMs)).toEqual([15000, 30000, 60000, 120000, 120000, 120000]);
});

it('session resume retries up to 3 times', () => {
  expect(resumeRetryAllowed(0)).toBe(true);
  expect(resumeRetryAllowed(2)).toBe(true);
  expect(resumeRetryAllowed(3)).toBe(false);
});

it('stopped turns recheck every 5 seconds', () => {
  expect(STOPPED_TURN_RECHECK_MS).toBe(5000);
});

it('a cold provider start has a 5-minute grace window', () => {
  expect(COLD_START_GRACE_MS).toBe(300000);
  expect(coldStartGraceExpired(0, 300000)).toBe(false);
  expect(coldStartGraceExpired(0, 300001)).toBe(true);
});

it('refuses an attempt number below 1', () => {
  expect(() => sessionBusyBackoffMs(0)).toThrow(/attempt/i);
});
