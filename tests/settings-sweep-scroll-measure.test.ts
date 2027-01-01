import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';

// The sweep counts a control only when it can be hit inside the viewport. A control below the
// fold is not measured, so a layout change can drop it from the count without removing it from the
// page (batch 24c: two Storage buttons at y=894 left the count). Every candidate control is scrolled
// into view before its box and hit test are read.
it('the sweep scrolls each candidate control into view before it measures it', () => {
  const src = readFileSync('scripts/r19-21/settings-sweep.mts', 'utf8');
  const measure = src.slice(src.indexOf('async function measureMain'), src.indexOf('const rows: Row[]'));
  expect(measure).toMatch(/scrollIntoView\(/);
});
