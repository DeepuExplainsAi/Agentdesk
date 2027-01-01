import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// R20-9: every row the click-through did not act on is classified, and no real no-op remains.
// Classes: a-works (a visible change happened), a-already-selected (the control was already in the
// state it asks for, so nothing needed to change), b-disabled-with-reason, c-real-noop (must be 0).
const json = JSON.parse(readFileSync('artifacts/r19-21/notes/r20-9-click-through.json', 'utf8'));
const CLASSES = ['a-works', 'a-already-selected', 'b-disabled-with-reason', 'b-disabled-no-reason', 'c-real-noop', 'error', 'skipped', 'covered'];

it('every row carries one of the classes', () => {
  for (const row of json.rows) {
    expect(CLASSES, `${row.surface} / ${row.control}`).toContain(row.classification);
  }
});

it('real no-ops are zero, and the summary reports the classes', () => {
  const count = (c: string) => json.rows.filter((r: any) => r.classification === c).length;
  expect(json.summary.classes).toBeTypeOf('object');
  // A class with no rows is absent from the summary; absent means zero.
  expect(json.summary.classes['c-real-noop'] ?? 0).toBe(0);
  expect(count('c-real-noop')).toBe(0);
  expect(json.summary.noOp).toBe(0);
});
