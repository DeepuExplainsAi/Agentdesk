// AUD-01-106-B: IDLE watcher timers. Pure: the caller supplies time and counts.
export const IDLE_TIMING = {
  settleMs: 1_000,
  keepaliveMs: 120_000,
  reconnectMinMs: 30_000,
  reconnectMaxMs: 300_000,
  throttleMinMs: 60_000,
  throttleMaxMs: 900_000,
} as const;

export function settled(lastEventAt: number, now: number): boolean {
  return now - lastEventAt >= IDLE_TIMING.settleMs;
}

export function keepaliveDue(lastPollAt: number, now: number): boolean {
  return now - lastPollAt >= IDLE_TIMING.keepaliveMs;
}

/** attempt 0 is the first reconnect: 30 s, then doubling, capped at 300 s. */
export function reconnectDelayMs(attempt: number): number {
  return Math.min(IDLE_TIMING.reconnectMaxMs, IDLE_TIMING.reconnectMinMs * 2 ** Math.min(attempt, 30));
}

/** consecutive is 1 for the first throttle: 60 s, then doubling, capped at 900 s. */
export function throttleCooldownMs(consecutive: number): number {
  return Math.min(IDLE_TIMING.throttleMaxMs, IDLE_TIMING.throttleMinMs * 2 ** Math.max(0, Math.min(consecutive - 1, 30)));
}
