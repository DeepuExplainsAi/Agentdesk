import { it, expect } from 'vitest';
import { IDLE_TIMING, settled, keepaliveDue, reconnectDelayMs, throttleCooldownMs } from '../server/idle-watcher-timing';

// AUD-01-106-B: IDLE watcher timers. A 1000 ms settle debounce, a 120 s keepalive poll, reconnect backoff from 30 s to
// 300 s, and per-account throttle cooldowns from 60 s to 900 s. Both backoffs double (the spec says exponential and
// does not name the factor; doubling is the interpretation recorded in the task plan).
it('uses the spec timings', () => {
  expect(IDLE_TIMING).toEqual({
    settleMs: 1_000,
    keepaliveMs: 120_000,
    reconnectMinMs: 30_000,
    reconnectMaxMs: 300_000,
    throttleMinMs: 60_000,
    throttleMaxMs: 900_000,
  });
});

it('fires after a 1000 ms quiet settle window', () => {
  expect(settled(5_000, 5_999)).toBe(false);
  expect(settled(5_000, 6_000)).toBe(true);
});

it('polls the keepalive every 120 s', () => {
  expect(keepaliveDue(0, 119_999)).toBe(false);
  expect(keepaliveDue(0, 120_000)).toBe(true);
});

it('reconnects after 30 s, doubling per attempt, capped at 300 s', () => {
  expect([0, 1, 2, 3, 4, 9].map(reconnectDelayMs)).toEqual([30_000, 60_000, 120_000, 240_000, 300_000, 300_000]);
});

it('throttle cooldown starts at 60 s, doubles per consecutive throttle, capped at 900 s', () => {
  expect([1, 2, 3, 4, 5].map(throttleCooldownMs)).toEqual([60_000, 120_000, 240_000, 480_000, 900_000]);
});
