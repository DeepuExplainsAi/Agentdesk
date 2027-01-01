import { it, expect } from 'vitest';
import { minimumVersionDecision } from '../shared/minimum-version';

// Spec file 01, section 8.9 and file 02 section 1.2: a client below the upstream mandatory version is locked.
it('locks a client below the required version and allows one at or above it', () => {
  expect(minimumVersionDecision('1.4.9', '1.5.0')).toBe('locked');
  expect(minimumVersionDecision('1.5.0', '1.5.0')).toBe('ok');
  expect(minimumVersionDecision('1.5.1', '1.5.0')).toBe('ok');
  expect(minimumVersionDecision('2.0.0', '1.5.0')).toBe('ok');
});

it('compares numerically, not as text', () => {
  expect(minimumVersionDecision('1.10.0', '1.9.0')).toBe('ok');
  expect(minimumVersionDecision('1.9.0', '1.10.0')).toBe('locked');
});

it('allows every client when no threshold is set', () => {
  expect(minimumVersionDecision('0.0.1', null)).toBe('ok');
});

it('refuses a version that is not numeric semver', () => {
  expect(() => minimumVersionDecision('1.5', '1.0.0')).toThrow('numeric semver');
  expect(() => minimumVersionDecision('1.0.0', 'latest')).toThrow('numeric semver');
});
