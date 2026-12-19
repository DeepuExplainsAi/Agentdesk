import { it, expect } from 'vitest';
import { UPDATE_FIRST_CHECK_MS, UPDATE_INTERVAL_MS, UPDATE_CHECK_TIMEOUT_MS, UPDATE_STALL_MS, UPDATE_INSTALL_TIMEOUT_MS, UPDATE_LOG_BYTES, MIN_VERSION_FIRST_MS, MIN_VERSION_INTERVAL_MS, MIN_VERSION_HTTP_TIMEOUT_MS, nextUpdateCheck, nextMinVersionCheck } from '../server/update-timing';

// Spec file 01, section 8.9: the application update check runs 12 s after launch and then hourly (90 s check, 120 s
// stall, 300 s install timeouts, 1 MiB log). The minimum-version check runs 15 s after boot and every 6 h, with a 10 s
// HTTP timeout.
it('uses the spec values', () => {
  expect(UPDATE_FIRST_CHECK_MS).toBe(12000);
  expect(UPDATE_INTERVAL_MS).toBe(3600000);
  expect(UPDATE_CHECK_TIMEOUT_MS).toBe(90000);
  expect(UPDATE_STALL_MS).toBe(120000);
  expect(UPDATE_INSTALL_TIMEOUT_MS).toBe(300000);
  expect(UPDATE_LOG_BYTES).toBe(1024 * 1024);
  expect(MIN_VERSION_FIRST_MS).toBe(15000);
  expect(MIN_VERSION_INTERVAL_MS).toBe(6 * 3600000);
  expect(MIN_VERSION_HTTP_TIMEOUT_MS).toBe(10000);
});

it('schedules the first update check at launch + 12 s, then every hour', () => {
  expect(nextUpdateCheck(null, 1000)).toBe(13000);
  expect(nextUpdateCheck(13000, 1000)).toBe(13000 + 3600000);
});

it('schedules the minimum-version check at boot + 15 s, then every 6 h', () => {
  expect(nextMinVersionCheck(null, 0)).toBe(15000);
  expect(nextMinVersionCheck(15000, 0)).toBe(15000 + 6 * 3600000);
});
