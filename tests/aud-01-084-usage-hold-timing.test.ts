import { it, expect } from 'vitest';
import { usageLimitHold } from '../server/preflight-decision';
import { HOLD_TIMES } from '../server/provider-holds';

// Spec file 01 section 7.2 (AUD-01-084): a known reset holds until resetAt plus a 30 s grace. An unknown reset polls
// every 15 minutes from the report, so a held lane is tried again and the provider's headers refresh.
const MIN = 60000;

it('a known reset holds until the reset time plus the 30 s grace, then releases', () => {
  expect(HOLD_TIMES.resetGraceMs).toBe(30000);
  expect(usageLimitHold({ remaining: 0, total: 10, reportedAt: 0, resetAt: 5000 }, 1000)).toEqual({
    held: true,
    resetAt: 5000 + 30000,
  });
  expect(usageLimitHold({ remaining: 0, total: 10, reportedAt: 0, resetAt: 5000 }, 35000)).toEqual({ held: false });
});

it('an unknown reset polls every 15 minutes from the report, so a stalled lane is tried again', () => {
  expect(usageLimitHold({ remaining: 0, total: 10, reportedAt: 0 }, 1000)).toEqual({ held: true, resetAt: 15 * MIN });
  expect(usageLimitHold({ remaining: 0, total: 10, reportedAt: 0 }, 15 * MIN)).toEqual({ held: false });
});

it('a provider with remaining quota is never held', () => {
  expect(usageLimitHold({ remaining: 3, total: 10, reportedAt: 0, resetAt: 5000 }, 1000)).toEqual({ held: false });
});
