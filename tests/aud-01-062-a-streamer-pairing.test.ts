import { it, expect } from 'vitest';
import { OneTimePin, streamerAuthOk } from '../server/streamer-pairing';

// AUD-01-062-A: streamer pairing. A PIN pairs once: a correct PIN is accepted once and then spent, and a wrong PIN is
// refused. The streamer auth header is compared in constant time. The PIN length and lifetime are not named in the spec,
// so the caller supplies the PIN value.
it('accepts a correct one-time PIN once and refuses a wrong or spent PIN', () => {
  const pin = new OneTimePin();
  expect(pin.consume('123456')).toBe(false);
  pin.issue('123456');
  expect(pin.consume('000000')).toBe(false);
  expect(pin.consume('123456')).toBe(true);
  expect(pin.consume('123456')).toBe(false);
});

it('a new PIN replaces an unspent one', () => {
  const pin = new OneTimePin();
  pin.issue('111111');
  pin.issue('222222');
  expect(pin.consume('111111')).toBe(false);
  expect(pin.consume('222222')).toBe(true);
});

it('the streamer auth header must match exactly and must be present', () => {
  expect(streamerAuthOk('tok-abc', 'tok-abc')).toBe(true);
  expect(streamerAuthOk('tok-abd', 'tok-abc')).toBe(false);
  expect(streamerAuthOk('tok-ab', 'tok-abc')).toBe(false);
  expect(streamerAuthOk(undefined, 'tok-abc')).toBe(false);
  expect(streamerAuthOk('', '')).toBe(false);
});
