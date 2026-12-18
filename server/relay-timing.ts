// Spec file 01, section 6.1 row 13: stdio relay and repository proxy timings. Pure.
export const RELAY_STOP_GRACE_MS = 2000;
export const RELAY_DRAIN_MS = 1000;
export const REPO_REQUEST_TIMEOUT_MS = 300000;
export const REPO_CONNECT_TIMEOUT_MS = 20000;

export function stopGraceExpired(stopRequestedAt: number, now: number): boolean {
  return now - stopRequestedAt >= RELAY_STOP_GRACE_MS;
}
