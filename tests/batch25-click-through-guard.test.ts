import { it, expect } from 'vitest';
// @ts-expect-error plain .mjs helper
import { surfaceOpened, scopeSelector } from '../scripts/r19-21/surface-guard.mjs';

// Batch 25 C3: a press is recorded under a surface only when that surface is open, and the list is
// scoped to the surface's own root.
it('a top-level surface is open only when its rail button is the current page', () => {
  expect(surfaceOpened('top: Usage', { railCurrent: 'Usage' })).toBe(true);
  expect(surfaceOpened('top: Usage', { railCurrent: 'Agents' })).toBe(false);
  expect(surfaceOpened('top: More pages', { moreOpen: true })).toBe(true);
  expect(surfaceOpened('top: More pages', { railCurrent: 'Agents', moreOpen: false })).toBe(false);
});

it('a settings section is open only when Settings is open and that section is active', () => {
  expect(surfaceOpened('settings: open', { settingsOpen: true })).toBe(true);
  expect(surfaceOpened('settings: open', { settingsOpen: false, railCurrent: 'Agents' })).toBe(
    false,
  );
  expect(
    surfaceOpened('settings: General', { settingsOpen: true, sectionCurrent: 'General' }),
  ).toBe(true);
  // The failed case from the recorded run: Settings never opened, so no section can count as open.
  expect(surfaceOpened('settings: Updates', { settingsOpen: false, sectionCurrent: null })).toBe(
    false,
  );
  expect(
    surfaceOpened('settings: Updates', { settingsOpen: true, sectionCurrent: 'General' }),
  ).toBe(false);
});

it('the list is scoped to the surface root, so the rail is never listed under a page', () => {
  expect(scopeSelector('top: Usage')).toBe('main.main');
  expect(scopeSelector('settings: General')).toBe('.settings-layout');
});
