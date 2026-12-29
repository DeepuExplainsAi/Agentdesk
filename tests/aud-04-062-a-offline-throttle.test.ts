import { it, expect } from 'vitest';
import { OFFLINE_HOSTS, offlineRetryDelayMs, wakePollMs, healthyResetDue } from '../server/offline-host-throttle';

// AUD-04-062-A: offline host throttling. A focused desktop retries offline hosts every 60000 ms and a background one every
// 300000 ms once its 10-minute recently-online grace has expired. A waking hosted server is polled every 5000 ms. Staying
// healthy for 30000 ms resets the failure backoff counters.
it('names the offline host timings', () => {
  expect(OFFLINE_HOSTS).toEqual({ focusedMs: 60_000, backgroundMs: 300_000, wakePollMs: 5_000, healthyResetMs: 30_000 });
});

it('retries every 60000 ms when focused and every 300000 ms in the background after the grace', () => {
  expect(offlineRetryDelayMs({ focused: true, graceExpired: false })).toBe(60_000);
  // Unfocused inside the grace is unnamed in the spec: no value is invented.
  expect(offlineRetryDelayMs({ focused: false, graceExpired: false })).toBeNull();
  expect(offlineRetryDelayMs({ focused: true, graceExpired: true })).toBe(60_000);
  expect(offlineRetryDelayMs({ focused: false, graceExpired: true })).toBe(300_000);
});

it('polls a waking hosted server every 5000 ms', () => {
  expect(wakePollMs()).toBe(5_000);
});

it('resets the backoff after 30000 ms of health', () => {
  expect(healthyResetDue(0, 29_999)).toBe(false);
  expect(healthyResetDue(0, 30_000)).toBe(true);
});
