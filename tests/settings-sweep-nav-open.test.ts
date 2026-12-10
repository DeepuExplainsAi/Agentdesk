import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';
import { openedFromNav } from '../scripts/settings-coverage.mjs';

// The app rail has its own "Providers" button. A heading that matches a section name can exist
// behind the settings overlay, so a section counts as opened only when its settings-nav button is
// the active one.
it('a section is opened only when its settings-nav button is the active one', () => {
  expect(openedFromNav('Providers', 'General')).toBe(false);
  expect(openedFromNav('Providers', 'Providers')).toBe(true);
  expect(openedFromNav('Keyboard', '')).toBe(false);
});

it('the sweep clicks section buttons inside the settings nav, never an unscoped name match', () => {
  const src = readFileSync('scripts/r19-21/settings-sweep.mts', 'utf8');
  expect(src).toMatch(/Settings sections/);
  expect(src).not.toMatch(/getByRole\('button', \{ name: section, exact: true \}\)\s*\.first\(\)/);
});
