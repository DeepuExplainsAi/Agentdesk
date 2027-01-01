// Spec file 04 row 47 (AUD-04-047): turn-start grace window for the drain. Pure.
export const TURN_START_GRACE_MS = 300000;

/** A launch claim is stuck when its run has produced no first progress within the grace window. */
export function launchClaimStuck(
  entry: { launchedAt: number; started: boolean },
  now: number,
): boolean {
  return !entry.started && now - entry.launchedAt >= TURN_START_GRACE_MS;
}
