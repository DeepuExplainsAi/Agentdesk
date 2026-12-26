import { it, expect } from 'vitest';
import { canTransition } from '../server/routine-run-status';

// Spec file 03 (AUD-03-117-E): a user can cancel a queued or running routine run. A run that already finished
// cannot be cancelled. This proves the transition table for both kinds of run.
it('a queued or running agent run can be cancelled', () => {
  expect(canTransition('queued', 'cancelled', 'agent')).toBe(true);
  expect(canTransition('running', 'cancelled', 'agent')).toBe(true);
});

it('a queued or running channel run can be cancelled', () => {
  expect(canTransition('queued', 'cancelled', 'channel')).toBe(true);
  expect(canTransition('running', 'cancelled', 'channel')).toBe(true);
});

it('a finished run cannot be cancelled', () => {
  for (const state of ['succeeded', 'failed', 'interrupted', 'cancelled'] as const) {
    expect(canTransition(state, 'cancelled', 'agent')).toBe(false);
  }
});
