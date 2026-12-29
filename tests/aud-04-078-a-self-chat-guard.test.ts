import { it, expect } from 'vitest';
import { SELF_CHAT, bucketStart, bucketRetained, pausedUntil, pairingExpired } from '../server/self-chat-guard';

// AUD-04-078-A: self-chat burst guard. Automated replies are bucketed in 10-second windows, kept for 6 hours. Exceeding
// the rate pauses self-chat ingestion for 600000 ms. Incoming pairing requests expire after 3600000 ms.
it('names the self-chat guard timings', () => {
  expect(SELF_CHAT).toEqual({ bucketMs: 10_000, retainMs: 6 * 3_600_000, pauseMs: 600_000, pairingTtlMs: 3_600_000 });
});

it('buckets replies into 10-second windows', () => {
  expect(bucketStart(10_000)).toBe(10_000);
  expect(bucketStart(19_999)).toBe(10_000);
  expect(bucketStart(20_000)).toBe(20_000);
});

it('keeps buckets for 6 hours', () => {
  const now = 100 * 3_600_000;
  expect(bucketRetained(now - 6 * 3_600_000, now)).toBe(true);
  expect(bucketRetained(now - 6 * 3_600_000 - 1, now)).toBe(false);
});

it('pauses self-chat ingestion for 600000 ms once the rate is exceeded', () => {
  expect(pausedUntil(1_000, 1_000)).toBe(601_000);
});

it('expires an incoming pairing request after 3600000 ms', () => {
  expect(pairingExpired(0, 3_599_999)).toBe(false);
  expect(pairingExpired(0, 3_600_000)).toBe(true);
});
