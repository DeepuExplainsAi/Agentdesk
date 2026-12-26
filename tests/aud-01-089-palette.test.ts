import { it, expect } from 'vitest';
import { workflowKinds } from '../src/components/workflow-kinds';

// Spec file 01 row 89 (AUD-01-089): the editor palette offers every graph node kind, so each one can be added.
const contractKinds = [
  'trigger', 'prompt', 'agent', 'model', 'condition', 'approval',
  'output', 'note', 'loop', 'group', 'asset', 'image',
];

it('the editor palette has exactly one entry for each of the twelve graph node kinds', () => {
  const offered = workflowKinds.map((k) => k.kind).sort();
  expect(offered).toEqual([...contractKinds].sort());
  expect(new Set(offered).size).toBe(offered.length);
});

it('every palette entry has a name, a hint and an icon', () => {
  for (const entry of workflowKinds) {
    expect(entry.name.length).toBeGreaterThan(0);
    expect(entry.hint.length).toBeGreaterThan(0);
    expect(entry.icon.length).toBeGreaterThan(0);
  }
});
