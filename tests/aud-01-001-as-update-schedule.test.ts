import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { startUpdateSchedule } from '../desktop/update-schedule';
import { UPDATE_INTERVAL_MS, UPDATE_FIRST_CHECK_MS, UPDATE_CHECK_TIMEOUT_MS } from '../server/update-timing';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Spec file 01, section 8.9: application update check 12 s after launch, then hourly; each check bounded at 90 s.
it('runs the first check 12 s after launch and the next one an hour after it completes', async () => {
  const calls: number[] = [];
  const launchedAt = Date.now();
  const schedule = startUpdateSchedule({ launchedAt, check: async () => { calls.push(Date.now()); } });
  await vi.advanceTimersByTimeAsync(UPDATE_FIRST_CHECK_MS - 1);
  expect(calls).toEqual([]);
  await vi.advanceTimersByTimeAsync(1);
  expect(calls).toEqual([launchedAt + UPDATE_FIRST_CHECK_MS]);
  await vi.advanceTimersByTimeAsync(UPDATE_INTERVAL_MS - 1);
  expect(calls.length).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(calls.length).toBe(2);
  expect(calls[1] - calls[0]).toBe(UPDATE_INTERVAL_MS);
  schedule.stop();
});

it('abandons a check that never finishes after 90 s, reports it, and keeps the schedule going', async () => {
  const errors: unknown[] = [];
  let calls = 0;
  const launchedAt = Date.now();
  const schedule = startUpdateSchedule({
    launchedAt,
    check: () => { calls += 1; return new Promise(() => {}); },
    onError: (e) => errors.push(e),
  });
  await vi.advanceTimersByTimeAsync(UPDATE_FIRST_CHECK_MS + UPDATE_CHECK_TIMEOUT_MS);
  expect(calls).toBe(1);
  expect(errors.length).toBe(1);
  await vi.advanceTimersByTimeAsync(UPDATE_INTERVAL_MS);
  expect(calls).toBe(2);
  schedule.stop();
});

it('reports a failed check and still schedules the next one', async () => {
  const errors: unknown[] = [];
  let calls = 0;
  const schedule = startUpdateSchedule({
    launchedAt: Date.now(),
    check: async () => { calls += 1; throw new Error('feed down'); },
    onError: (e) => errors.push(e),
  });
  await vi.advanceTimersByTimeAsync(UPDATE_FIRST_CHECK_MS + UPDATE_INTERVAL_MS);
  expect(calls).toBe(2);
  expect(errors.length).toBe(2);
  schedule.stop();
});

it('stop prevents every later check', async () => {
  let calls = 0;
  const schedule = startUpdateSchedule({ launchedAt: Date.now(), check: async () => { calls += 1; } });
  schedule.stop();
  await vi.advanceTimersByTimeAsync(UPDATE_FIRST_CHECK_MS + 2 * UPDATE_INTERVAL_MS);
  expect(calls).toBe(0);
});

it('desktop main starts the schedule for a configured updater and stops it before quit', () => {
  const src = readFileSync('desktop/main.ts', 'utf8');
  expect(src).toContain("from './update-schedule'");
  expect(src).toMatch(/startUpdateSchedule\(\{[\s\S]{0,200}check: \(\) => manager\.check\(\)/);
  expect(src).toMatch(/before-quit'[\s\S]{0,200}updateSchedule\?\.stop\(\)/);
});
