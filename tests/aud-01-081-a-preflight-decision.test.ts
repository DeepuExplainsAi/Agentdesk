import { it, expect } from 'vitest';
import { PREFLIGHT_HOLDS, firstPreflightHold } from '../server/turn-scheduler';
import { laneMayDrain } from '../server/preflight-decision';

// Spec file 01, section 7.2 (AUD-01-081): a lane stays queued without draining whenever any guard applies, and the
// guards are checked in their spec order. Property over all 16 holds: each hold alone stops the drain, and when
// several apply the earliest in spec order is the one reported.
it('a lane with no hold active may drain', () => {
  expect(laneMayDrain(new Set())).toBe(true);
});

it('each of the 16 holds alone keeps the lane queued and is the reported hold', () => {
  expect(PREFLIGHT_HOLDS).toHaveLength(16);
  for (const hold of PREFLIGHT_HOLDS) {
    expect(laneMayDrain(new Set([hold]))).toBe(false);
    expect(firstPreflightHold(new Set([hold]))).toBe(hold);
  }
});

it('when several holds apply, the earliest in spec order is reported', () => {
  for (let i = 0; i < PREFLIGHT_HOLDS.length; i++) {
    for (let j = i + 1; j < PREFLIGHT_HOLDS.length; j++) {
      expect(firstPreflightHold(new Set([PREFLIGHT_HOLDS[j], PREFLIGHT_HOLDS[i]]))).toBe(PREFLIGHT_HOLDS[i]);
    }
  }
});

it('an unknown reason does not hold the lane', () => {
  expect(laneMayDrain(new Set(['not-a-hold']))).toBe(true);
});
