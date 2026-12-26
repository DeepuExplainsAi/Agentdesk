import { it, expect } from 'vitest';
// @ts-expect-error plain .mjs helper
import { b5Verdict } from '../scripts/r19-21/b5-verdict.mjs';

// Review 5: a measurement that fails must exit nonzero, never report NOT REPRODUCED.
const row = { ok: true, textareaHeightPx: 42, draftScrollHeightPx: 300, contextLineTopPx: 700 };
it('a missing measurement fails the check instead of reporting NOT REPRODUCED', () => {
  const v = b5Verdict({ ok: false, area: true, hint: false }, row);
  expect(v.label).toBe('MEASUREMENT FAILED');
  expect(v.exitCode).not.toBe(0);
  const w = b5Verdict(row, { ok: false, area: false, hint: true });
  expect(w.label).toBe('MEASUREMENT FAILED');
  expect(w.exitCode).not.toBe(0);
});
it('a complete measurement with no change reports NOT REPRODUCED and exits 0', () => {
  expect(b5Verdict(row, { ...row })).toEqual({ label: 'NOT REPRODUCED', exitCode: 0 });
});
it('growth or a moved context line reports REPRODUCED', () => {
  expect(b5Verdict(row, { ...row, textareaHeightPx: 90 }).label).toBe('REPRODUCED');
  expect(b5Verdict(row, { ...row, contextLineTopPx: 650 }).label).toBe('REPRODUCED');
});
