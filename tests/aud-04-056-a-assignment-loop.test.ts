import { it, expect } from 'vitest';
import { findHandoffCycle, branchOnLoop, applyLoopControl } from '../server/assignment-loop';

// Spec file 04 row (AUD-04-056), slice A: a cyclic handoff among channel agents (an agent that appears twice in the chain)
// pauses the branch with a loop notice and offers Continue (clears the depth guard), Reassign (new owner from the other
// participants) and Cancel (fails the branch). The spec gives no hop-depth number, so only cycles are detected here.
it('a repeated agent in the handoff chain is a cycle; a chain with no repeat is not', () => {
  expect(findHandoffCycle(['a', 'b', 'a'])).toBe('a');
  expect(findHandoffCycle(['a', 'a'])).toBe('a');
  expect(findHandoffCycle(['a', 'b', 'c'])).toBeNull();
});

it('a cycle pauses the branch with a loop notice and the three controls', () => {
  expect(branchOnLoop(['a', 'b', 'a'])).toEqual({
    state: 'paused',
    notice: 'assignment-loop',
    controls: ['continue', 'reassign', 'cancel'],
  });
  expect(branchOnLoop(['a', 'b'])).toEqual({ state: 'running', notice: null, controls: [] });
});

it('Continue clears the depth guard and keeps the current owner', () => {
  const after = applyLoopControl({ owner: 'a', chain: ['a', 'b', 'a'], state: 'paused' }, { control: 'continue' });
  expect(after).toEqual({ owner: 'a', chain: ['a'], state: 'running' });
});

it('Reassign moves ownership to another participant and resets the chain', () => {
  const after = applyLoopControl(
    { owner: 'a', chain: ['a', 'b', 'a'], state: 'paused' },
    { control: 'reassign', to: 'c' },
  );
  expect(after).toEqual({ owner: 'c', chain: ['c'], state: 'running' });
  expect(() =>
    applyLoopControl({ owner: 'a', chain: ['a', 'b', 'a'], state: 'paused' }, { control: 'reassign', to: 'a' }),
  ).toThrow('Reassign needs another channel agent');
});

it('Cancel fails the branch', () => {
  expect(applyLoopControl({ owner: 'a', chain: ['a', 'b', 'a'], state: 'paused' }, { control: 'cancel' }).state).toBe('failed');
});
