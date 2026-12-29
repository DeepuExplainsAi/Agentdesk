import { it, expect } from 'vitest';
import { periodicSyncIntervalMs, rawFetchWithinCap, RAW_FETCH_CAP_BYTES, shouldPurgeTemplatePicture } from '../server/watcher-bounds';
import { reconnectDelayMs } from '../server/idle-watcher-timing';

// AUD-04-082-A: watcher backoff and data bounds. Reconnects back off 30000 to 300000 ms. Periodic sync runs every 30000
// ms while active and backs off to 300000 ms while idle (doubling per idle round, the same interpretation as the timers).
// A full raw source fetch stops above 5242880 bytes. An unused compose template picture older than 24 hours is purged.
it('reconnects back off between 30000 and 300000 ms', () => {
  expect(reconnectDelayMs(0)).toBe(30_000);
  expect(reconnectDelayMs(20)).toBe(300_000);
});

it('periodic sync runs every 30000 ms when active and backs off to 300000 ms when idle', () => {
  expect(periodicSyncIntervalMs({ active: true, idleRounds: 0 })).toBe(30_000);
  expect(periodicSyncIntervalMs({ active: false, idleRounds: 0 })).toBe(30_000);
  expect(periodicSyncIntervalMs({ active: false, idleRounds: 2 })).toBe(120_000);
  expect(periodicSyncIntervalMs({ active: false, idleRounds: 9 })).toBe(300_000);
});

it('a full raw source fetch stops above 5242880 bytes', () => {
  expect(RAW_FETCH_CAP_BYTES).toBe(5_242_880);
  expect(rawFetchWithinCap(5_242_880)).toBe(true);
  expect(rawFetchWithinCap(5_242_881)).toBe(false);
});

it('purges an unused compose template picture only when it is older than 24 hours', () => {
  const now = 10 * 24 * 3_600_000;
  expect(shouldPurgeTemplatePicture({ inUse: false, uploadedAt: now - 24 * 3_600_000 - 1 }, now)).toBe(true);
  expect(shouldPurgeTemplatePicture({ inUse: false, uploadedAt: now - 24 * 3_600_000 }, now)).toBe(false);
  expect(shouldPurgeTemplatePicture({ inUse: true, uploadedAt: now - 99 * 3_600_000 }, now)).toBe(false);
});
