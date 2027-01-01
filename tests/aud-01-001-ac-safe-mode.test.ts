import { it, expect } from 'vitest';
import { safeModeRequired, SAFE_MODE_CRASH_LOOP } from '../server/crash-loop-policy';

// Spec file 01, section 6.1 row 10: safe-mode recovery starts when consecutive crash loops reach 3, or when a newer
// database version blocks normal startup.
it('uses 3 consecutive crashes as the crash loop limit', () => {
  expect(SAFE_MODE_CRASH_LOOP).toBe(3);
});

it('does not start safe mode below 3 consecutive crashes', () => {
  expect(safeModeRequired({ consecutiveCrashes: 2, newerDatabase: false })).toBe(false);
});

it('starts safe mode at 3 consecutive crashes', () => {
  expect(safeModeRequired({ consecutiveCrashes: 3, newerDatabase: false })).toBe(true);
});

it('starts safe mode when a newer database blocks startup, regardless of crash count', () => {
  expect(safeModeRequired({ consecutiveCrashes: 0, newerDatabase: true })).toBe(true);
});
