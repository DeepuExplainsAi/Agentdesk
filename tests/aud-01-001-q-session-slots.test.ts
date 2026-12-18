import { it, expect } from 'vitest';
import { SessionSlots, MAX_LIVE_SESSIONS, GRANT_TTL_MS, MOVE_COALESCE_MS, unconnectedExpired } from '../server/session-slots';

// Spec file 01, section 6.1 rows 2 and 4: remote screen proxy and live browser view allow 4 concurrent sessions;
// a grant or an unconnected session lasts 60 s; live view coalesces pointer moves over a 1 s hold.
it('uses the spec session values', () => {
  expect(MAX_LIVE_SESSIONS).toBe(4);
  expect(GRANT_TTL_MS).toBe(60000);
  expect(MOVE_COALESCE_MS).toBe(1000);
});

it('admits up to 4 sessions and refuses a fifth until one is released', () => {
  const s = new SessionSlots(MAX_LIVE_SESSIONS);
  const ids = ['a', 'b', 'c', 'd'].map((x) => s.acquire(x));
  expect(ids.every((x) => x)).toBe(true);
  expect(s.acquire('e')).toBe(false);
  s.release('b');
  expect(s.acquire('e')).toBe(true);
  expect(s.active).toBe(4);
});

it('acquiring the same session twice does not take a second slot', () => {
  const s = new SessionSlots(2);
  expect(s.acquire('x')).toBe(true);
  expect(s.acquire('x')).toBe(true);
  expect(s.active).toBe(1);
});

it('an unconnected session expires after 60 s; a connected one does not', () => {
  expect(unconnectedExpired(0, 60000, false)).toBe(false);
  expect(unconnectedExpired(0, 60001, false)).toBe(true);
  expect(unconnectedExpired(0, 60001, true)).toBe(false);
});

it('refuses a non-positive session limit', () => {
  expect(() => new SessionSlots(0)).toThrow(/limit/i);
});
