import { it, expect } from 'vitest';
import { CREDIT_MEDIA, catalogCacheMs, clampPollMs, retryAllowed, resubmitDue, conflictAction } from '../server/credit-media-timing';

// AUD-04-089-A: credit media service timings. Healthy catalogs and quotes are cached 600000 ms and failed fetches 60000
// ms. Generation polls stay between 2 and 30 s. HTTP 429 and 503 retry until a 600000 ms deadline. A queued job stalled
// past 200000 ms is resubmitted. A duplicate submission (409) adopts the existing job.
it('names the credit media timings', () => {
  expect(CREDIT_MEDIA).toEqual({
    healthyCacheMs: 600_000,
    failedCacheMs: 60_000,
    pollMinMs: 2_000,
    pollMaxMs: 30_000,
    retryDeadlineMs: 600_000,
    stalledResubmitMs: 200_000,
  });
});

it('caches healthy catalogs for 600000 ms and failed fetches for 60000 ms', () => {
  expect(catalogCacheMs(true)).toBe(600_000);
  expect(catalogCacheMs(false)).toBe(60_000);
});

it('clamps the job poll interval between 2 and 30 seconds', () => {
  expect(clampPollMs(500)).toBe(2_000);
  expect(clampPollMs(10_000)).toBe(10_000);
  expect(clampPollMs(90_000)).toBe(30_000);
});

it('retries 429 and 503 until the 600000 ms deadline and never retries other statuses', () => {
  expect(retryAllowed(429, 0, 599_999)).toBe(true);
  expect(retryAllowed(503, 0, 600_000)).toBe(false);
  expect(retryAllowed(400, 0, 1)).toBe(false);
});

it('resubmits a queued job stalled past 200000 ms', () => {
  expect(resubmitDue('queued', 0, 200_000)).toBe(false);
  expect(resubmitDue('queued', 0, 200_001)).toBe(true);
  expect(resubmitDue('running', 0, 999_999)).toBe(false);
});

it('adopts the existing job on a duplicate submission conflict', () => {
  expect(conflictAction(409)).toBe('adopt');
  expect(conflictAction(500)).toBe('none');
});
