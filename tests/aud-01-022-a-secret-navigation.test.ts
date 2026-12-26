import { it, expect } from 'vitest';
import { urlCarriesSecret } from '../server/secure-input';

// Spec file 01, section 7 (Protected Secret State, row 22): a navigation whose query or path carries a secret string is aborted.
const pw = 'p@ss w/rd#1';

it('matches a secret in the query as typed, percent-encoded, and in a double-encoded form', () => {
  expect(urlCarriesSecret(`https://fixture.invalid/next?token=${pw}`, [pw])).toBe(true);
  expect(urlCarriesSecret(`https://fixture.invalid/next?token=${encodeURIComponent(pw)}`, [pw])).toBe(true);
  expect(urlCarriesSecret(`https://fixture.invalid/next?t=${encodeURIComponent(encodeURIComponent(pw))}`, [pw])).toBe(true);
});

it('matches a secret in the path', () => {
  expect(urlCarriesSecret(`https://fixture.invalid/login/${encodeURIComponent(pw)}/done`, [pw])).toBe(true);
});

it('does not match a URL without the secret, or an empty secret', () => {
  expect(urlCarriesSecret('https://fixture.invalid/next?page=2', [pw])).toBe(false);
  expect(urlCarriesSecret('https://fixture.invalid/next', [''])).toBe(false);
  expect(urlCarriesSecret('https://fixture.invalid/next?x=1', [])).toBe(false);
});

it('checks every secret in the list (password and username)', () => {
  expect(urlCarriesSecret('https://fixture.invalid/next?u=alice', ['zz-secret', 'alice'])).toBe(true);
});
