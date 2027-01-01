import { it, expect } from 'vitest';
import { canGrowPool, POOL_GROWTH_FREEZE_MS } from '../server/mail-pool-policy';

// Spec file 04, row 185: a 120,000 ms pool growth freeze.
// Decision (task_plan.md): the freeze starts when a growth attempt fails. Growth is allowed again only once the
// freeze has run its full 120,000 ms (strictly after).
it('uses the spec freeze length', () => {
  expect(POOL_GROWTH_FREEZE_MS).toBe(120000);
});

it('allows growth when no attempt has failed', () => {
  expect(canGrowPool({ lastFailedAt: undefined, now: 0 })).toBe(true);
});

it('freezes growth for 120000 ms after a failed attempt, then allows it', () => {
  expect(canGrowPool({ lastFailedAt: 1000, now: 1000 + 119999 })).toBe(false);
  expect(canGrowPool({ lastFailedAt: 1000, now: 1000 + 120000 })).toBe(false);
  expect(canGrowPool({ lastFailedAt: 1000, now: 1000 + 120001 })).toBe(true);
});
