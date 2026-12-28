import { it, expect } from 'vitest';
import { pushReconnectDelayMs, webhookRetryCapMs, PUSH_RECONNECT } from '../server/push-reconnect';

// AUD-04-058-A: push-signaling reconnect starts at 2000 ms, doubles up to 300000 ms, and adds up to 14000 ms of jitter
// after global outages. Webhook-only fallback routes cap code-host sync retries at 60000 ms.
it('names the reconnect curve from the spec', () => {
  expect(PUSH_RECONNECT).toEqual({ startMs: 2_000, maxMs: 300_000, jitterMaxMs: 14_000, webhookCapMs: 60_000 });
});

it('doubles from 2000 ms and caps at 300000 ms, with no jitter when the jitter input is zero', () => {
  expect(pushReconnectDelayMs({ attempt: 0, jitterMs: 0 })).toBe(2_000);
  expect(pushReconnectDelayMs({ attempt: 1, jitterMs: 0 })).toBe(4_000);
  expect(pushReconnectDelayMs({ attempt: 30, jitterMs: 0 })).toBe(300_000);
});

it('adds jitter up to 14000 ms and clamps the jitter input to that range', () => {
  expect(pushReconnectDelayMs({ attempt: 0, jitterMs: 13_999 })).toBe(15_999);
  expect(pushReconnectDelayMs({ attempt: 0, jitterMs: 50_000 })).toBe(16_000);
  expect(pushReconnectDelayMs({ attempt: 0, jitterMs: -5 })).toBe(2_000);
});

it('caps webhook-only fallback retries at 60000 ms', () => {
  expect(webhookRetryCapMs(10_000)).toBe(10_000);
  expect(webhookRetryCapMs(90_000)).toBe(60_000);
});
