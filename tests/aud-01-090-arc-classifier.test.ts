import { it, expect } from 'vitest';
import { classifyArcs, invalidatedNodes } from '../server/workflow-arcs';

// Spec file 01 row 90 (AUD-01-090): walk edges to separate forward DAG flow from backward retry/loop arcs, and
// invalidate stale step results selectively. Backward arcs never carry invalidation downstream.
const n = (id: string) => ({ id, kind: 'prompt' }) as any;
const e = (id: string, from: string, to: string) => ({ id, from, to, type: 'text' }) as any;

it('an acyclic graph has only forward arcs', () => {
  const g = { nodes: ['A', 'B', 'C', 'D'].map(n), edges: [e('ab', 'A', 'B'), e('bc', 'B', 'C'), e('dc', 'D', 'C')] } as any;
  expect(classifyArcs(g)).toEqual({ forward: ['ab', 'bc', 'dc'], backward: [] });
});

it('the arc that closes a cycle is the only backward arc', () => {
  const g = { nodes: ['A', 'B', 'C'].map(n), edges: [e('ab', 'A', 'B'), e('bc', 'B', 'C'), e('cb', 'C', 'B')] } as any;
  expect(classifyArcs(g)).toEqual({ forward: ['ab', 'bc'], backward: ['cb'] });
});

it('invalidating a node marks it and its forward descendants only', () => {
  const g = { nodes: ['A', 'B', 'C', 'D'].map(n), edges: [e('ab', 'A', 'B'), e('bc', 'B', 'C'), e('dc', 'D', 'C')] } as any;
  expect(invalidatedNodes(g, ['B'])).toEqual(['B', 'C']);
  expect(invalidatedNodes(g, ['D'])).toEqual(['C', 'D']);
});

it('a backward arc does not carry invalidation to the node it points at', () => {
  const g = { nodes: ['A', 'B', 'C'].map(n), edges: [e('ab', 'A', 'B'), e('bc', 'B', 'C'), e('cb', 'C', 'B')] } as any;
  expect(invalidatedNodes(g, ['C'])).toEqual(['C']);
});
