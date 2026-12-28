// AUD-04-058-A: reconnect curve for push-signalling sockets and the webhook fallback cap. Pure.
export const PUSH_RECONNECT = { startMs: 2_000, maxMs: 300_000, jitterMaxMs: 14_000, webhookCapMs: 60_000 } as const;

/** Exponential delay from startMs, doubling per attempt up to maxMs, plus jitter clamped to [0, jitterMaxMs]. */
export function pushReconnectDelayMs(input: { attempt: number; jitterMs: number }): number {
  const base = Math.min(PUSH_RECONNECT.startMs * 2 ** Math.min(input.attempt, 30), PUSH_RECONNECT.maxMs);
  const jitter = Math.min(Math.max(input.jitterMs, 0), PUSH_RECONNECT.jitterMaxMs);
  return base + jitter;
}

/** Webhook-only fallback routes retry code-host synchronisation no later than webhookCapMs. */
export function webhookRetryCapMs(delayMs: number): number {
  return Math.min(delayMs, PUSH_RECONNECT.webhookCapMs);
}
