import { it, expect } from 'vitest';
import {
  PROBE_TIMEOUT_MS,
  RECHECK_OFFSETS_MS,
  STABILITY_WINDOW_MS,
  nextRecheck,
  isStable,
} from '../server/permission-probes';

// AUD-04-075-A: probe timeouts and progressive re-checks after a permission change or intermittent drop.
// Re-checks run at 2, 5, 15, 30 and 60 seconds after the change. The stability window is 300 seconds of healthy state.
it('the probe timeouts and offsets match the spec', () => {
  expect(PROBE_TIMEOUT_MS.macosScreenRecording).toBe(10_000);
  expect(PROBE_TIMEOUT_MS.macosAccessibility).toBe(10_000);
  expect(PROBE_TIMEOUT_MS.linuxCompositorInput).toBe(4_000);
  expect(RECHECK_OFFSETS_MS).toEqual([2_000, 5_000, 15_000, 30_000, 60_000]);
  expect(STABILITY_WINDOW_MS).toBe(300_000);
});

it('re-checks are scheduled at the offsets from the change, one after another', () => {
  expect(nextRecheck(100_000, 0)).toBe(102_000);
  expect(nextRecheck(100_000, 1)).toBe(105_000);
  expect(nextRecheck(100_000, 4)).toBe(160_000);
  expect(nextRecheck(100_000, 5)).toBeNull();
});

it('the state is stable only after 300 seconds of healthy time', () => {
  expect(isStable(0, 299_999)).toBe(false);
  expect(isStable(0, 300_000)).toBe(true);
});
