import { it, expect } from 'vitest';
import { providerFailure } from '../server/providers';

// Slice B of spec file 04, section 4, Rate Limit: the parsed Retry-After delay reaches the provider error
// for HTTP 429 and 503 only. The message stays neutral: no status code and no header text.

it('a 429 with Retry-After carries the wait, with positive jitter, under the cap', () => {
  const error = providerFailure(429, '', 'Fixture', '7');
  expect(error.reason).toBe('rate_limited');
  expect(error.retryAfterMs).toBeGreaterThanOrEqual(7000);
  expect(error.retryAfterMs).toBeLessThanOrEqual(8000);
});

it('a 503 with Retry-After carries the wait too', () => {
  const error = providerFailure(503, '', 'Fixture', '2');
  expect(error.retryAfterMs).toBeGreaterThanOrEqual(2000);
  expect(error.retryAfterMs).toBeLessThanOrEqual(3000);
});

it('other statuses and a missing header carry no wait', () => {
  expect(providerFailure(500, '', 'Fixture', '2').retryAfterMs).toBeUndefined();
  expect(providerFailure(429, '', 'Fixture', null).retryAfterMs).toBeUndefined();
  expect(providerFailure(429, '', 'Fixture').retryAfterMs).toBeUndefined();
});

it('the message does not echo the header or the status', () => {
  const message = providerFailure(429, '', 'Fixture', '7').message;
  expect(message).not.toMatch(/retry-after/i);
  expect(message).not.toMatch(/\b7\b/);
  expect(message).not.toMatch(/HTTP/);
});
