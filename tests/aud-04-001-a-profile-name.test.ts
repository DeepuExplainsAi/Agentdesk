import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';

// Spec file 04 section 12 (AUD-04-001-A): user profile display names are 3 to 20
// characters and reject unsafe invisible control sequences.
const schema = (commandSchemas as any)['settings.update'];
const accepts = (profileName: string) => schema.safeParse({ profileName }).success;

it('accepts a profile display name of 3 to 20 characters', () => {
  expect(accepts('Deepu')).toBe(true);
  expect(accepts('abc')).toBe(true);
  expect(accepts('a'.repeat(20))).toBe(true);
});

it('refuses profile display names shorter than 3 or longer than 20 characters', () => {
  expect(accepts('ab')).toBe(false);
  expect(accepts('a'.repeat(21))).toBe(false);
  expect(accepts('   ab   ')).toBe(false); // trimmed before the length check
});

it('refuses invisible and control characters in profile display names', () => {
  expect(accepts('Dee\u200Bp')).toBe(false); // zero-width space
  expect(accepts('\u202Eabcd')).toBe(false); // bidi override
  expect(accepts('De\u0007ep')).toBe(false); // bell control
  expect(accepts('De\uFEFFep')).toBe(false); // byte order mark
});
