import { it, expect } from 'vitest';
import { isSecureInputUrl } from '../server/secure-input';

// Spec file 01, section 7 (Vault Injection Rules, row 21), check (1): the top-level page must be HTTPS.
// Used by server/browser-login.ts for the secure-input request and for the fill.
it('accepts an https top-level page', () => {
  expect(isSecureInputUrl('https://fixture.invalid/login')).toBe(true);
  expect(isSecureInputUrl('https://accounts.example.test:8443/a?b=c')).toBe(true);
});

it('refuses plain http, even on loopback', () => {
  expect(isSecureInputUrl('http://fixture.invalid/login')).toBe(false);
  expect(isSecureInputUrl('http://127.0.0.1:3000/login')).toBe(false);
});

it('refuses non-web and unparseable pages', () => {
  expect(isSecureInputUrl('file:///tmp/login.html')).toBe(false);
  expect(isSecureInputUrl('about:blank')).toBe(false);
  expect(isSecureInputUrl('')).toBe(false);
  expect(isSecureInputUrl('not a url')).toBe(false);
});
