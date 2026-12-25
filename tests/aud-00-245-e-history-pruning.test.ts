import { it, expect } from 'vitest';
import { pruneHistory } from '../server/phone-link-guard';

// Spec file 00 row 664 (AUD-00-245-E): periodic pruning of the phone message history. The maximum age is a required input
// (the spec names no window), and each run keeps only records newer than the cutoff.
it('the maximum age is a required positive integer', () => {
  expect(() => pruneHistory([], 1000, 0)).toThrow(/age/);
  expect(() => pruneHistory([], 1000, 1.5)).toThrow(/age/);
});

it('records older than the window are removed and newer ones are kept in order', () => {
  const history = [
    { id: 'a', at: 100 },
    { id: 'b', at: 600 },
    { id: 'c', at: 950 },
  ];
  const result = pruneHistory(history, 1000, 500);
  expect(result.kept.map((r) => r.id)).toEqual(['b', 'c']);
  expect(result.removed).toBe(1);
});

it('a record exactly at the cutoff is removed', () => {
  const result = pruneHistory([{ id: 'edge', at: 500 }], 1000, 500);
  expect(result.kept).toEqual([]);
  expect(result.removed).toBe(1);
});
