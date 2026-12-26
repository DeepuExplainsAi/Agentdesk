import { it, expect } from 'vitest';
import { stateAfterRestart } from '../server/routine-run-status';

// Spec file 03 (AUD-03-117-D): a run that was in flight when the app stopped cannot finish. An agent run
// becomes Interrupted. A channel run has no Interrupted state, so it becomes Failed. Queued runs and runs
// waiting on a confirmation card keep their state, and finished runs never move.
it('a running agent run becomes interrupted at restart', () => {
  expect(stateAfterRestart('running', 'agent')).toBe('interrupted');
});

it('a running channel run becomes failed at restart, since channels have no Interrupted state', () => {
  expect(stateAfterRestart('running', 'channel')).toBe('failed');
});

it('queued and needs-attention runs keep their state across a restart', () => {
  expect(stateAfterRestart('queued', 'agent')).toBe('queued');
  expect(stateAfterRestart('needs_attention', 'agent')).toBe('needs_attention');
});

it('finished runs never move at restart', () => {
  for (const state of ['succeeded', 'failed', 'interrupted', 'cancelled'] as const) {
    expect(stateAfterRestart(state, 'agent')).toBe(state);
  }
});
