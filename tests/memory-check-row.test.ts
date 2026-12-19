import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The memory "propose learning" checkbox must sit on the same line as its label, like the keep-one
// checkbox in Reach. A bare <label> lets the global label rule push the box onto its own line.
it('the learning checkbox label uses the check-row layout', () => {
  const src = readFileSync('src/components/MemoryPreferences.tsx', 'utf8');
  const i = src.indexOf("tr('mb91859001a0a')");
  expect(i).toBeGreaterThan(0);
  const before = src.slice(0, i);
  const open = before.lastIndexOf('<label');
  expect(src.slice(open, open + 40)).toContain('class="check-row"');
});
