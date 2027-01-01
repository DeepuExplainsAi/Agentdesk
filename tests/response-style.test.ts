import { it, expect } from 'vitest';
import { narrationVisible, workingSignal } from '../shared/response-style';

it('shows live deltas by default and hides only unfinished assistant output in final mode', () => {
  expect(narrationVisible({ role: 'assistant', status: 'streaming' }, undefined)).toBe(true);
  expect(narrationVisible({ role: 'assistant', status: 'streaming' }, 'live')).toBe(true);
  expect(narrationVisible({ role: 'assistant', status: 'streaming' }, 'final')).toBe(false);
  for (const status of ['complete', 'error', 'stopped'] as const)
    expect(narrationVisible({ role: 'assistant', status }, 'final')).toBe(true);
  expect(narrationVisible({ role: 'user', status: 'complete' }, 'final')).toBe(true);
  expect(narrationVisible({ role: 'system', status: 'complete' }, 'final')).toBe(true);
});
it('changes the in-app dock working signal without inventing native overlay support', () => {
  expect(workingSignal('live', 'working')).toBe(true);
  expect(workingSignal('final', 'working')).toBe(false);
  expect(workingSignal('live', 'idle')).toBe(false);
});
