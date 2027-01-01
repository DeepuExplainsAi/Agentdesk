import { it, expect } from 'vitest';
import { canTransition, assertTransition, RUN_STATES, CHANNEL_RUN_STATES, triggerStart } from '../server/routine-run-status';

// Spec file 03 row 256 (AUD-03-117), slice A: scheduled, manual, webhook and script triggers enqueue a run as Queued; a run advances
// to Running, pauses cleanly at Needs Attention on a human confirmation card, and finishes as Succeeded, Failed, Interrupted or
// Cancelled. Channel routine runs share the same transitions except Interrupted.
it('every trigger kind starts a run as Queued', () => {
  for (const kind of ['scheduled', 'manual', 'webhook', 'script'] as const) expect(triggerStart(kind)).toBe('queued');
});

it('the agent run states are the spec set: Queued, Running, Needs Attention, Succeeded, Failed, Interrupted, Cancelled', () => {
  expect([...RUN_STATES].sort()).toEqual(
    ['queued', 'running', 'needs_attention', 'succeeded', 'failed', 'interrupted', 'cancelled'].sort(),
  );
});

it('the normal path runs from Queued to Running to a finished outcome, and a confirmation card pauses it', () => {
  expect(canTransition('queued', 'running', 'agent')).toBe(true);
  expect(canTransition('running', 'needs_attention', 'agent')).toBe(true);
  expect(canTransition('needs_attention', 'running', 'agent')).toBe(true);
  expect(canTransition('running', 'succeeded', 'agent')).toBe(true);
  expect(canTransition('running', 'failed', 'agent')).toBe(true);
  expect(canTransition('running', 'interrupted', 'agent')).toBe(true);
  expect(canTransition('queued', 'cancelled', 'agent')).toBe(true);
});

it('a finished run never moves again, and a queued run cannot jump to an outcome', () => {
  expect(canTransition('succeeded', 'running', 'agent')).toBe(false);
  expect(canTransition('cancelled', 'queued', 'agent')).toBe(false);
  expect(canTransition('queued', 'succeeded', 'agent')).toBe(false);
  expect(() => assertTransition('failed', 'running', 'agent')).toThrow(/cannot move/i);
});

it('channel runs have the same transitions without Interrupted', () => {
  expect(CHANNEL_RUN_STATES).not.toContain('interrupted');
  expect(canTransition('running', 'interrupted', 'channel')).toBe(false);
  expect(canTransition('running', 'succeeded', 'channel')).toBe(true);
  expect(canTransition('needs_attention', 'running', 'channel')).toBe(true);
});
