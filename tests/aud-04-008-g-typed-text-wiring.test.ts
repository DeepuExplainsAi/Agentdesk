import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { typedTextAllowed } from '../server/browser-bounds';

// AUD-04-008-G: the typed-text cap is enforced where the browser type action runs. Over-cap text is refused
// before the page is touched. (Real page typing needs Chromium, which is blocked here, so the wiring is checked
// in source, following the checkpointer wiring test.)
const source = readFileSync(join(process.cwd(), 'server', 'browser.ts'), 'utf8');

it('the type branch refuses over-cap text before any page call', () => {
  expect(source).toMatch(/import \{[^}]*\btypedTextAllowed\b[^}]*\} from '\.\/browser-bounds';/);
  const branch = source.indexOf("if (input.kind === 'type') {");
  expect(branch).toBeGreaterThan(-1);
  const guard = source.indexOf('typedTextAllowed(input.text', branch);
  const pageCall = source.indexOf('target.evaluate', branch);
  expect(guard).toBeGreaterThan(branch);
  expect(guard).toBeLessThan(pageCall);
});

it('the gate allows 50000 characters and refuses 50001', () => {
  expect(typedTextAllowed('a'.repeat(50_000))).toBe(true);
  expect(typedTextAllowed('a'.repeat(50_001))).toBe(false);
});
