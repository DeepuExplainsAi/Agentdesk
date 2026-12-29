// AUD-04-062-A: offline host throttling and wake polling. Pure.
export const OFFLINE_HOSTS = { focusedMs: 60_000, backgroundMs: 300_000, wakePollMs: 5_000, healthyResetMs: 30_000 } as const;

/**
 * Focused desktops retry every 60 s. In the background the 300 s delay applies once the recently-online grace expired.
 * Unfocused inside the grace is not named in the spec, so it returns null for the caller to decide.
 */
export function offlineRetryDelayMs(state: { focused: boolean; graceExpired: boolean }): number | null {
  if (state.focused) return OFFLINE_HOSTS.focusedMs;
  return state.graceExpired ? OFFLINE_HOSTS.backgroundMs : null;
}

export function wakePollMs(): number {
  return OFFLINE_HOSTS.wakePollMs;
}

/** True once a host has stayed healthy for 30 s, which resets its failure backoff counters. */
export function healthyResetDue(healthySince: number, now: number): boolean {
  return now - healthySince >= OFFLINE_HOSTS.healthyResetMs;
}
