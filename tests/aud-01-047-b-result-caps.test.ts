import { it, expect } from 'vitest';
import { capResult, RESULT_MAX_ROWS, RESULT_MAX_BYTES, CELL_MAX_CHARS } from '../server/result-caps';

// Spec file 01, section 6 row (AUD-01-047): a query returns at most 500 rows and 256,000 bytes; a cell holds at most
// 2,000 characters. Decision (task_plan.md): row and byte limits return the rows that fit and set truncated; a cell over
// its limit refuses the query, because cutting a cell would silently change data.
it('uses the spec values', () => {
  expect(RESULT_MAX_ROWS).toBe(500);
  expect(RESULT_MAX_BYTES).toBe(256000);
  expect(CELL_MAX_CHARS).toBe(2000);
});

it('returns 500 rows untruncated and truncates the 501st', () => {
  const rows = Array.from({ length: 500 }, (_, i) => ({ i }));
  const at = capResult(rows);
  expect(at).toMatchObject({ ok: true, truncated: false });
  if (at.ok) expect(at.rows).toHaveLength(500);
  const over = capResult([...rows, { i: 500 }]);
  expect(over).toMatchObject({ ok: true, truncated: true });
  if (over.ok) expect(over.rows).toHaveLength(500);
});

it('keeps the rows that fit in 256,000 bytes and never returns more', () => {
  const big = 'y'.repeat(1000);
  const rows = Array.from({ length: 300 }, () => ({ big }));
  const out = capResult(rows);
  expect(out.ok).toBe(true);
  if (out.ok) {
    expect(out.truncated).toBe(true);
    expect(Buffer.byteLength(JSON.stringify(out.rows), 'utf8')).toBeLessThanOrEqual(RESULT_MAX_BYTES);
    expect(out.rows.length).toBeGreaterThan(0);
    expect(out.rows.length).toBeLessThan(300);
  }
});

it('accepts a cell at 2,000 characters and refuses one character over', () => {
  expect(capResult([{ t: 'c'.repeat(2000) }])).toMatchObject({ ok: true, truncated: false });
  expect(capResult([{ t: 'c'.repeat(2001) }])).toEqual({ ok: false, reason: 'cell-too-large' });
});
