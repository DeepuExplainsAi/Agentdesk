import { it, expect } from 'vitest';
import { overlayAllowed, overlayRefreshMs, overlayAutoHideDue, displayLockReleaseDue, OVERLAY_LIMITS } from '../server/desktop-overlay-policy';

// AUD-01-036-A: highlight overlays cover up to 8 target windows of at least 120 px per side, refresh every 33 ms (250 ms
// while searching), hide after 60 s without activity; the display-awake lock releases after 600 s idle.
it('names the overlay limits from the spec', () => {
  expect(OVERLAY_LIMITS).toEqual({
    maxWindows: 8,
    minTargetPx: 120,
    cornerRadiusPx: 12,
    refreshMs: 33,
    searchRefreshMs: 250,
    autoHideMs: 60_000,
    displayIdleReleaseMs: 600_000,
  });
});

it('allows an overlay on up to 8 windows that are at least 120 px per side', () => {
  expect(overlayAllowed({ openOverlays: 7, width: 120, height: 120 })).toBe(true);
  expect(overlayAllowed({ openOverlays: 8, width: 500, height: 500 })).toBe(false);
  expect(overlayAllowed({ openOverlays: 0, width: 119, height: 500 })).toBe(false);
});

it('refreshes at 33 ms and 250 ms while searching', () => {
  expect(overlayRefreshMs(false)).toBe(33);
  expect(overlayRefreshMs(true)).toBe(250);
});

it('hides the overlay after 60 seconds of inactivity and releases the display lock after 600 seconds idle', () => {
  expect(overlayAutoHideDue({ lastActivityAt: 0, now: 59_999 })).toBe(false);
  expect(overlayAutoHideDue({ lastActivityAt: 0, now: 60_000 })).toBe(true);
  expect(displayLockReleaseDue({ lastControlAt: 0, now: 599_999 })).toBe(false);
  expect(displayLockReleaseDue({ lastControlAt: 0, now: 600_000 })).toBe(true);
});
