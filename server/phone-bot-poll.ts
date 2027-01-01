// AUD-04-079-A: dedicated phone bot polling rules. Pure.
export const PHONE_BOT_TIMING = {
  sendMs: 60_000,
  mediaMs: 300_000,
  rateLimitPauseMs: 60_000,
  retryStartMs: 2_000,
  retryMaxMs: 60_000,
} as const;

export function pollRetryDelayMs(attempt: number): number {
  return Math.min(PHONE_BOT_TIMING.retryStartMs * 2 ** Math.min(attempt, 30), PHONE_BOT_TIMING.retryMaxMs);
}

/** 409: another poller took over, so this one stops. 429: pause for the rate-limit window. Anything else retries. */
export function pollStatusAction(status: number): 'stop' | 'pause-60000' | 'retry' {
  if (status === 409) return 'stop';
  if (status === 429) return 'pause-60000';
  return 'retry';
}

export function transferTimedOut(kind: 'send' | 'media', elapsedMs: number): boolean {
  return elapsedMs >= (kind === 'send' ? PHONE_BOT_TIMING.sendMs : PHONE_BOT_TIMING.mediaMs);
}
