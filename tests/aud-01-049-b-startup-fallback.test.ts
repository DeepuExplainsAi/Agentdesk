import { it, expect } from 'vitest';
import { StartupFallback, STARTUP_FAILURE_LIMIT } from '../server/child-fallback';

// Spec file 00 row 151 (AUD-01-049): after 3 consecutive utility-child startup failures the coordinator spawns directly
// in the main process, so pending automation never stalls. Decision (task_plan.md): the direct mode lasts until restart,
// so a later success does not flip the mode back.
it('uses the spec limit of 3 consecutive failures', () => {
  expect(STARTUP_FAILURE_LIMIT).toBe(3);
});

it('stays on the utility child after one or two failures', () => {
  const f = new StartupFallback();
  f.recordStartupFailure();
  f.recordStartupFailure();
  expect(f.mode()).toBe('utility');
});

it('a success resets the consecutive count', () => {
  const f = new StartupFallback();
  f.recordStartupFailure();
  f.recordStartupFailure();
  f.recordStartupSuccess();
  f.recordStartupFailure();
  f.recordStartupFailure();
  expect(f.mode()).toBe('utility');
});

it('falls back to direct spawning after 3 consecutive failures, and stays there', () => {
  const f = new StartupFallback();
  f.recordStartupFailure();
  f.recordStartupFailure();
  f.recordStartupFailure();
  expect(f.mode()).toBe('direct');
  f.recordStartupSuccess();
  expect(f.mode()).toBe('direct');
});
