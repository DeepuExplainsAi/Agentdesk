import { it, expect } from 'vitest';
import {
  sessionBusyDelayMs,
  RESUME_RETRY_LIMIT,
  STALLED_RECHECK_MS,
  COLD_START_GRACE_MS,
} from '../server/transient-recovery';

// Spec file 01 row 82 (AUD-01-082): session-busy errors back off exponentially from 15 s to 120 s; session resume
// timeouts retry up to 3 times; stalled stopped turns recheck every 5 s; cold provider turn starts get a 5-minute grace.
it('session-busy backoff doubles from 15 s and caps at 120 s', () => {
  expect([1, 2, 3, 4, 5, 9].map(sessionBusyDelayMs)).toEqual([15000, 30000, 60000, 120000, 120000, 120000]);
  expect(() => sessionBusyDelayMs(0)).toThrow();
});

it('the timing constants match the spec', () => {
  expect(RESUME_RETRY_LIMIT).toBe(3);
  expect(STALLED_RECHECK_MS).toBe(5000);
  expect(COLD_START_GRACE_MS).toBe(300000);
});
