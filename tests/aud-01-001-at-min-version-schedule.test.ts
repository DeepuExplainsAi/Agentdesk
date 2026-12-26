import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { startMinimumVersionSchedule } from '../desktop/update-schedule';
import { MIN_VERSION_FIRST_MS, MIN_VERSION_INTERVAL_MS, MIN_VERSION_HTTP_TIMEOUT_MS } from '../server/update-timing';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Spec file 01, section 8.9: forced minimum-version check 15 s after boot, then every 6 hours, 10 s HTTP timeout.
it('checks 15 s after boot and then 6 hours after each completed check', async () => {
  const calls: number[] = [];
  const bootedAt = Date.now();
  const schedule = startMinimumVersionSchedule({ launchedAt: bootedAt, check: async () => { calls.push(Date.now()); } });
  await vi.advanceTimersByTimeAsync(MIN_VERSION_FIRST_MS - 1);
  expect(calls).toEqual([]);
  await vi.advanceTimersByTimeAsync(1);
  expect(calls).toEqual([bootedAt + MIN_VERSION_FIRST_MS]);
  await vi.advanceTimersByTimeAsync(MIN_VERSION_INTERVAL_MS);
  expect(calls.length).toBe(2);
  expect(calls[1] - calls[0]).toBe(MIN_VERSION_INTERVAL_MS);
  schedule.stop();
});

it('gives up on a check that is still waiting after 10 s and keeps the schedule going', async () => {
  const errors: unknown[] = [];
  let calls = 0;
  const schedule = startMinimumVersionSchedule({
    launchedAt: Date.now(),
    check: () => { calls += 1; return new Promise(() => {}); },
    onError: (e) => errors.push(e),
  });
  await vi.advanceTimersByTimeAsync(MIN_VERSION_FIRST_MS + MIN_VERSION_HTTP_TIMEOUT_MS);
  expect(calls).toBe(1);
  expect(errors.length).toBe(1);
  await vi.advanceTimersByTimeAsync(MIN_VERSION_INTERVAL_MS);
  expect(calls).toBe(2);
  schedule.stop();
});
