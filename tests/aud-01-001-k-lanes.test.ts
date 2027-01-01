import { it, expect } from 'vitest';
import { laneFor } from '../server/lanes';

// Spec file 01, section 7.1: each agent has independent lanes: main chat (and routines by default), a sequential
// external messaging lane, one lane per collaboration channel, and one lane per background task or workflow run.
it('routes direct chat and default routines to the main chat lane of the agent', () => {
  expect(laneFor({ kind: 'chat', agentId: 'a1' })).toBe('main:a1');
  expect(laneFor({ kind: 'routine', agentId: 'a1' })).toBe('main:a1');
});

it('gives external messaging its own sequential lane per agent', () => {
  expect(laneFor({ kind: 'external', agentId: 'a1' })).toBe('external:a1');
  expect(laneFor({ kind: 'external', agentId: 'a1' })).not.toBe(laneFor({ kind: 'chat', agentId: 'a1' }));
});

it('gives each channel and each background task or workflow run its own lane', () => {
  expect(laneFor({ kind: 'channel', agentId: 'a1', id: 'c9' })).toBe('channel:a1:c9');
  expect(laneFor({ kind: 'channel', agentId: 'a1', id: 'c8' })).not.toBe(laneFor({ kind: 'channel', agentId: 'a1', id: 'c9' }));
  expect(laneFor({ kind: 'background', agentId: 'a1', id: 't1' })).toBe('task:a1:t1');
  expect(laneFor({ kind: 'workflow', agentId: 'a1', id: 'w1' })).toBe('task:a1:w1');
});

it('refuses a channel, background or workflow lane without an id', () => {
  expect(() => laneFor({ kind: 'channel', agentId: 'a1' })).toThrow(/id/i);
  expect(() => laneFor({ kind: 'background', agentId: 'a1' })).toThrow(/id/i);
});
