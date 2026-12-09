import { it, expect } from 'vitest';
// @ts-expect-error plain .mjs helper shared with the settings sweep
import { coverageFailures, missingCoverage } from '../scripts/settings-coverage.mjs';

it('a section that did not open, or measured no controls, fails the sweep', () => {
  const failures = coverageFailures([
    { section: 'Voice', scale: 1, opened: false, controls: 0, screenshot: 'a.png' },
    { section: 'Keyboard', scale: 1.25, opened: true, controls: 0, screenshot: 'b.png' },
    { section: 'General', scale: 1, opened: true, controls: 12, screenshot: 'c.png' },
  ]);
  expect(failures).toEqual(['100% Voice: did not open', '125% Keyboard: no controls measured']);
});

it('every section must be covered at every scale', () => {
  const coverage = [{ section: 'General', scale: 1, opened: true, controls: 3, screenshot: 'g.png' }];
  expect(missingCoverage(coverage, ['General', 'Voice'], [1, 1.25])).toEqual([
    'General at 125%',
    'Voice at 100%',
    'Voice at 125%',
  ]);
});

// Both scopes are swept. The same tab name (General) appears in each, so coverage keys include the scope.
// A scope button opens when it flips the scope; a section opens when its heading matches.
import { sectionName, scopeSwitchOpened } from '../scripts/settings-coverage.mjs';

it('local-scope sections are covered separately from the same names in the default scope', () => {
  expect(sectionName('Your settings', 'General')).not.toBe(sectionName('Local server settings', 'General'));
  const coverage = [
    { section: sectionName('Your settings', 'General'), scale: 1, opened: true, controls: 4, screenshot: 'a.png' },
  ];
  expect(
    missingCoverage(coverage, [sectionName('Local server settings', 'General')], [1]),
  ).toEqual([`${sectionName('Local server settings', 'General')} at 100%`]);
});

it('a scope button counts as opened only when it flips the scope', () => {
  expect(scopeSwitchOpened('Local server settings', 'Your settings')).toBe(true);
  expect(scopeSwitchOpened('Local server settings', 'Local server settings')).toBe(false);
  expect(scopeSwitchOpened('Providers', 'Your settings')).toBe(false);
});
