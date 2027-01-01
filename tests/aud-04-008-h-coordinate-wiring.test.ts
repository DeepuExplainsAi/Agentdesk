import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { coordinateAllowed } from '../server/browser-bounds';

// AUD-04-008-H: click coordinates are bounded to +/-100000 where the browser click action runs, before the mouse
// is moved. The contract schema is stricter (-10000..20000); this server gate is the authoritative bound.
// Real clicking needs Chromium (blocked here), so the wiring is checked in source.
const source = readFileSync(join(process.cwd(), 'server', 'browser.ts'), 'utf8');

it('the click branch checks coordinates before page.mouse.click', () => {
  expect(source).toContain('coordinateAllowed');
  const branch = source.indexOf("if (input.kind === 'click') {");
  expect(branch).toBeGreaterThan(-1);
  const guard = source.indexOf('coordinateAllowed(input.x', branch);
  const mouse = source.indexOf('page.mouse.click', branch);
  expect(guard).toBeGreaterThan(branch);
  expect(guard).toBeLessThan(mouse);
});

it('coordinates allow 100000 and refuse 100001 in either direction', () => {
  expect(coordinateAllowed(100_000)).toBe(true);
  expect(coordinateAllowed(-100_000)).toBe(true);
  expect(coordinateAllowed(100_001)).toBe(false);
  expect(coordinateAllowed(-100_001)).toBe(false);
});
