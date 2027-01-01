// AUD-01-036-A: timing and count rules for target window highlight overlays and the display-awake lock. Pure.
export const OVERLAY_LIMITS = {
  maxWindows: 8,
  minTargetPx: 120,
  cornerRadiusPx: 12,
  refreshMs: 33,
  searchRefreshMs: 250,
  autoHideMs: 60_000,
  displayIdleReleaseMs: 600_000,
} as const;

export function overlayAllowed(input: { openOverlays: number; width: number; height: number }): boolean {
  if (input.openOverlays >= OVERLAY_LIMITS.maxWindows) return false;
  return input.width >= OVERLAY_LIMITS.minTargetPx && input.height >= OVERLAY_LIMITS.minTargetPx;
}

export function overlayRefreshMs(searching: boolean): number {
  return searching ? OVERLAY_LIMITS.searchRefreshMs : OVERLAY_LIMITS.refreshMs;
}

export function overlayAutoHideDue(input: { lastActivityAt: number; now: number }): boolean {
  return input.now - input.lastActivityAt >= OVERLAY_LIMITS.autoHideMs;
}

export function displayLockReleaseDue(input: { lastControlAt: number; now: number }): boolean {
  return input.now - input.lastControlAt >= OVERLAY_LIMITS.displayIdleReleaseMs;
}
