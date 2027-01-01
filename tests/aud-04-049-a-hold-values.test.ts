import { it, expect } from 'vitest';
import { holdUntil, HOLD_TIMES } from '../server/provider-holds';

// AUD-04-049-A: usage limit gate hold values. Failed-model cooldown 600000 ms; credential holds double up to 3600000 ms;
// known reset timestamps get a 30000 ms grace; missing reset windows poll no later than 900000 ms apart.
// Label: proof test, passed on its first run (the hold values were already built under AUD-01-084).
it('keeps the spec hold values', () => {
  expect(HOLD_TIMES.transientMs).toBe(600_000);
  expect(HOLD_TIMES.credentialCapMs).toBe(3_600_000);
  expect(HOLD_TIMES.resetGraceMs).toBe(30_000);
  expect(HOLD_TIMES.pollMs).toBe(900_000);
});

it('doubles credential holds and caps them at 3600000 ms', () => {
  const now = 0;
  expect(holdUntil({ kind: 'credential', repeats: 1 }, now)).toBe(600_000);
  expect(holdUntil({ kind: 'credential', repeats: 2 }, now)).toBe(1_200_000);
  expect(holdUntil({ kind: 'credential', repeats: 3 }, now)).toBe(2_400_000);
  expect(holdUntil({ kind: 'credential', repeats: 9 }, now)).toBe(3_600_000);
});

it('adds the 30000 ms grace after a known reset', () => {
  expect(holdUntil({ kind: 'known-reset', resetAt: 100_000 }, 0)).toBe(130_000);
});
