// AUD-04-075-A: permission probe timeouts and progressive re-checks. Pure schedule; the caller runs the probes.

export const PROBE_TIMEOUT_MS = {
  macosScreenRecording: 10_000,
  macosAccessibility: 10_000,
  linuxCompositorInput: 4_000,
} as const;

/** Re-check offsets in milliseconds after a permission change or intermittent drop. */
export const RECHECK_OFFSETS_MS = [2_000, 5_000, 15_000, 30_000, 60_000] as const;
export const STABILITY_WINDOW_MS = 300_000;

/** Time of the re-check with this index after the change at changedAt, or null once all are scheduled. */
export function nextRecheck(changedAt: number, index: number): number | null {
  const offset = RECHECK_OFFSETS_MS[index];
  return offset === undefined ? null : changedAt + offset;
}

/** True once the state has stayed healthy for the full stability window. */
export function isStable(healthySinceMs: number, now: number): boolean {
  return now - healthySinceMs >= STABILITY_WINDOW_MS;
}
