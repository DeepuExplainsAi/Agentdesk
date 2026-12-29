// AUD-04-089-A: credit media service timings and retry rules. Pure.
export const CREDIT_MEDIA = {
  healthyCacheMs: 600_000,
  failedCacheMs: 60_000,
  pollMinMs: 2_000,
  pollMaxMs: 30_000,
  retryDeadlineMs: 600_000,
  stalledResubmitMs: 200_000,
} as const;

export function catalogCacheMs(healthy: boolean): number {
  return healthy ? CREDIT_MEDIA.healthyCacheMs : CREDIT_MEDIA.failedCacheMs;
}

export function clampPollMs(ms: number): number {
  return Math.min(CREDIT_MEDIA.pollMaxMs, Math.max(CREDIT_MEDIA.pollMinMs, ms));
}

/** 429 and 503 retry until the deadline counted from the first attempt. Other statuses are not retried here. */
export function retryAllowed(status: number, firstAttemptAt: number, now: number): boolean {
  if (status !== 429 && status !== 503) return false;
  return now - firstAttemptAt < CREDIT_MEDIA.retryDeadlineMs;
}

export function resubmitDue(state: string, queuedSince: number, now: number): boolean {
  return state === 'queued' && now - queuedSince > CREDIT_MEDIA.stalledResubmitMs;
}

export function conflictAction(status: number): 'adopt' | 'none' {
  return status === 409 ? 'adopt' : 'none';
}
