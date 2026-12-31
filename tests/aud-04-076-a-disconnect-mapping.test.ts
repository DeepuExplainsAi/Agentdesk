import { it, expect } from 'vitest';
import { disconnectAction, reconnectDelayMs, DISCONNECT_TIMING } from '../server/disconnect-mapping';

// Spec file 04 row (AUD-04-076), slice A: protocol disconnect status mapping for the messaging link. 401 logs out; 403 and
// 411 halt with guidance; 440 yields to the other login; 408 during pairing permits one socket restart inside a 180 s link
// wait; 408 when connected and 428, 500, 503 and 515 back off from 2,000 ms up to 30,000 ms, and 60 s of stable uptime resets
// the backoff. Unlisted codes map to none (the spec names no action for them).
const pairing = { pairing: true, pairingElapsedMs: 0, restartsUsed: 0, stableUptimeMs: 0, attempt: 0 };
const connected = { pairing: false, pairingElapsedMs: 0, restartsUsed: 0, stableUptimeMs: 0, attempt: 0 };

it('the timing values match the spec', () => {
  expect(DISCONNECT_TIMING).toEqual({ startMs: 2000, maxMs: 30000, stableResetMs: 60000, linkWaitMs: 180000 });
});

it('401 logs out: keys are invalidated and reconnects halt', () => {
  expect(disconnectAction(401, connected)).toEqual({ kind: 'logged-out', invalidateKeys: true, haltReconnect: true, relink: true });
});

it('403 and 411 halt reconnects with configuration guidance', () => {
  expect(disconnectAction(403, connected)).toEqual({ kind: 'halt', guidance: 'configuration' });
  expect(disconnectAction(411, connected)).toEqual({ kind: 'halt', guidance: 'configuration' });
});

it('440 yields cleanly to the other login', () => {
  expect(disconnectAction(440, connected)).toEqual({ kind: 'yield' });
});

it('408 while pairing restarts the socket once, then fails pairing; the link wait is 180 s', () => {
  expect(disconnectAction(408, pairing)).toEqual({ kind: 'pairing-restart' });
  expect(disconnectAction(408, { ...pairing, restartsUsed: 1 })).toEqual({ kind: 'pairing-fail' });
  expect(disconnectAction(408, { ...pairing, pairingElapsedMs: 180_000 })).toEqual({ kind: 'pairing-fail' });
});

it('408 while connected backs off', () => {
  expect(disconnectAction(408, connected)).toEqual({ kind: 'backoff', delayMs: 2000 });
});

it('428, 500, 503 and 515 back off on the exponential curve', () => {
  for (const code of [428, 500, 503, 515]) expect(disconnectAction(code, connected)).toEqual({ kind: 'backoff', delayMs: 2000 });
});

it('unlisted codes map to none', () => {
  expect(disconnectAction(418, connected)).toEqual({ kind: 'none' });
});

it('the backoff doubles from 2,000 ms, caps at 30,000 ms, and resets after 60 s of stable uptime', () => {
  expect(reconnectDelayMs(0, 0)).toBe(2000);
  expect(reconnectDelayMs(1, 0)).toBe(4000);
  expect(reconnectDelayMs(10, 0)).toBe(30000);
  expect(reconnectDelayMs(5, 60_000)).toBe(2000);
  expect(reconnectDelayMs(5, 59_999)).toBe(30000);
});
