// Spec file 01, section 7.2: transient recovery loop values. Pure.
const BUSY_BASE_MS = 15000;
const BUSY_CAP_MS = 120000;
const RESUME_RETRY_LIMIT = 3;
export const STOPPED_TURN_RECHECK_MS = 5000;
export const COLD_START_GRACE_MS = 300000;

export function sessionBusyBackoffMs(attempt: number): number {
  if (!Number.isInteger(attempt) || attempt < 1) throw new Error('Backoff attempt must be a whole number of 1 or more');
  return Math.min(BUSY_CAP_MS, BUSY_BASE_MS * 2 ** (attempt - 1));
}

export function resumeRetryAllowed(retriesDone: number): boolean {
  return retriesDone < RESUME_RETRY_LIMIT;
}

export function coldStartGraceExpired(startedAt: number, now: number): boolean {
  return now - startedAt > COLD_START_GRACE_MS;
}
