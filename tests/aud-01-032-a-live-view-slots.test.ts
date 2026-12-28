import { it, expect } from 'vitest';
import { LiveViewSlots, upgradeStatus, LIVE_VIEW_LIMITS } from '../server/live-view-slots';

// AUD-01-032-A: at most 4 live-view sessions; a slot that is not connected within 60 seconds is released.
// The WebSocket upgrade carries the bearer token as a subprotocol entry "bearer.<token>"; a missing or wrong token
// gets status 401 and the upgrade is refused.
it('names the capacity and timeout from the spec', () => {
  expect(LIVE_VIEW_LIMITS).toEqual({ maxSessions: 4, unconnectedSlotMs: 60_000 });
});

it('refuses a fifth live-view session and frees a slot that never connected after 60 seconds', () => {
  const slots = new LiveViewSlots();
  for (const id of ['a', 'b', 'c', 'd']) expect(slots.acquire(id, 0)).toBe('ok');
  expect(slots.acquire('e', 10)).toBe('full');
  slots.sweep(59_999);
  expect(slots.acquire('e', 59_999)).toBe('full');
  slots.sweep(60_000);
  expect(slots.acquire('e', 60_000)).toBe('ok');
});

it('keeps a connected slot past 60 seconds', () => {
  const slots = new LiveViewSlots();
  slots.acquire('a', 0);
  slots.markConnected('a');
  slots.sweep(120_000);
  expect(slots.count()).toBe(1);
});

it('accepts an upgrade with the right bearer subprotocol and returns 401 otherwise', () => {
  expect(upgradeStatus('chat, bearer.s3cret', 's3cret')).toEqual({ status: 101, protocol: 'bearer.s3cret' });
  expect(upgradeStatus('bearer.wrong', 's3cret')).toEqual({ status: 401 });
  expect(upgradeStatus(undefined, 's3cret')).toEqual({ status: 401 });
  expect(upgradeStatus('bearer.', 's3cret')).toEqual({ status: 401 });
});
