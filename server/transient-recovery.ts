// Spec file 01 row 82 (AUD-01-082): transient recovery timings. Pure.
export const SESSION_BUSY_MIN_MS = 15000;
export const SESSION_BUSY_MAX_MS = 120000;
export const RESUME_RETRY_LIMIT = 3;
export const STALLED_RECHECK_MS = 5000;
export const COLD_START_GRACE_MS = 300000;

/** Delay before retry `attempt` (1-based) after a session-busy error: 15 s, 30 s, 60 s, then 120 s. */
export function sessionBusyDelayMs(attempt: number): number {
  if (!Number.isInteger(attempt) || attempt < 1) throw new RangeError('attempt starts at 1');
  return Math.min(SESSION_BUSY_MAX_MS, SESSION_BUSY_MIN_MS * 2 ** (attempt - 1));
}
