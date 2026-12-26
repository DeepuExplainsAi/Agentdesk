import { it, expect } from 'vitest';
import { parsePastedAuthorization } from '../server/provider-signin';

// Spec file 00 (AUD-00-081-A): pasted-URL sign-in relay fallback. The user pastes the redirect URL
// the provider returned; the code is accepted only when the state matches the one this app issued.
const state = 'st-7f3a9c';

it('accepts a pasted redirect URL whose state matches and returns the code', () => {
  const pasted = `http://127.0.0.1:28417/callback?code=abc123&state=${state}`;
  expect(parsePastedAuthorization(pasted, state)).toEqual({ code: 'abc123' });
});

it('refuses a pasted URL whose state does not match', () => {
  const pasted = 'http://127.0.0.1:28417/callback?code=abc123&state=other';
  expect(() => parsePastedAuthorization(pasted, state)).toThrow(/state/i);
});

it('refuses a pasted URL with no code', () => {
  expect(() => parsePastedAuthorization(`http://127.0.0.1/cb?state=${state}`, state)).toThrow(/code/i);
});

it('refuses text that is not a URL and an oversized paste', () => {
  expect(() => parsePastedAuthorization('abc123', state)).toThrow(/URL/i);
  const long = `http://127.0.0.1/cb?code=${'x'.repeat(5000)}&state=${state}`;
  expect(() => parsePastedAuthorization(long, state)).toThrow(/too long/i);
});
