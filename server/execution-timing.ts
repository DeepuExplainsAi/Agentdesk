// Spec file 01, section 6 row (AUD-01-047): execution timing values and the child restart backoff. Pure.
export const STATEMENT_DEADLINE_MS = 5000;
export const BUSY_WAIT_MS = 2000;
export const QUEUE_WAIT_MS = 20000;
export const CHILD_START_DEADLINE_MS = 15000;
export const RESTART_BACKOFF_FIRST_MS = 30000;
export const RESTART_BACKOFF_MAX_MS = 300000;

/** Child restart wait for the nth consecutive crash (1 based): 30 s, doubling, capped at 300 s. */
export function restartBackoffMs(attempt: number): number {
  if (!Number.isInteger(attempt) || attempt < 1) throw new Error('Restart attempt must be a whole number from 1');
  return Math.min(RESTART_BACKOFF_MAX_MS, RESTART_BACKOFF_FIRST_MS * 2 ** (attempt - 1));
}

/** True only once more than limitMs has elapsed since startedAt. */
export function deadlinePassed(startedAt: number, now: number, limitMs: number): boolean {
  return now - startedAt > limitMs;
}
