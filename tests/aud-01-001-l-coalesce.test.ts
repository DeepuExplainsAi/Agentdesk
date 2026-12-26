import { it, expect } from 'vitest';
import { coalesceBatch, steeredMessages } from '../server/turn-coalesce';

// Spec file 01, section 7.1: starting a lane turn claims the head queued delivery along with co-queued inter-agent
// replies and plan continuations. Human messages flagged as steered inject into a running turn.
const q = [
  { id: 'h1', kind: 'human', steered: false, createdAt: 1 },
  { id: 'r1', kind: 'agent-reply', steered: false, createdAt: 2 },
  { id: 'h2', kind: 'human', steered: true, createdAt: 3 },
  { id: 'p1', kind: 'plan-continuation', steered: false, createdAt: 4 },
  { id: 'h3', kind: 'human', steered: false, createdAt: 5 },
] as const;

it('claims the head and the co-queued replies and continuations; human messages stay queued or are steered', () => {
  expect(coalesceBatch([...q]).map((m) => m.id)).toEqual(['h1', 'r1', 'p1']);
});

it('an empty queue yields an empty batch', () => {
  expect(coalesceBatch([])).toEqual([]);
});

it('lists steered human messages for injection into a running turn', () => {
  expect(steeredMessages([...q]).map((m) => m.id)).toEqual(['h2']);
});
