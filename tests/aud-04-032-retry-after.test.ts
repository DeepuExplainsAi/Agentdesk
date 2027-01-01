import { it, expect } from 'vitest';
import { retryAfterMs, RETRY_AFTER_MAX_MS, RETRY_AFTER_JITTER_MS } from '../shared/retry-after';

// Spec file 04, section 4, Rate Limit: HTTP 429 or 503 quota-rate exhaustion, parsing HTTP retry-after
// response headers with randomized positive jitter capped at report maximum wait bounds.
// The spec line gives no number for the maximum; RETRY_AFTER_MAX_MS is the recorded decision (task_plan.md).

const now = Date.parse('2026-12-03T10:00:00Z');

it('reads delta-seconds as milliseconds', () => {
  expect(retryAfterMs('2', now, () => 0)).toBe(2000);
  expect(retryAfterMs(' 0 ', now, () => 0)).toBe(0);
});

it('reads an HTTP date as the time left until that date', () => {
  const date = new Date(now + 5000).toUTCString();
  expect(retryAfterMs(date, now, () => 0)).toBe(5000);
});

it('a date already in the past waits zero, not a negative delay', () => {
  const date = new Date(now - 60000).toUTCString();
  expect(retryAfterMs(date, now, () => 0)).toBe(0);
});

it('returns undefined when the header is missing or unreadable', () => {
  expect(retryAfterMs(null, now)).toBeUndefined();
  expect(retryAfterMs('', now)).toBeUndefined();
  expect(retryAfterMs('soon', now)).toBeUndefined();
  expect(retryAfterMs('-3', now)).toBeUndefined();
});

it('adds positive jitter only: never less than the header asks, never more than the jitter bound', () => {
  expect(retryAfterMs('10', now, () => 0)).toBe(10000);
  const high = retryAfterMs('10', now, () => 0.999)!;
  expect(high).toBeGreaterThanOrEqual(10000);
  expect(high).toBeLessThanOrEqual(10000 + RETRY_AFTER_JITTER_MS);
});

it('caps the wait at the maximum, jitter included', () => {
  expect(retryAfterMs('100000', now, () => 0.999)).toBe(RETRY_AFTER_MAX_MS);
  expect(retryAfterMs('3600', now, () => 0)).toBe(RETRY_AFTER_MAX_MS);
});
