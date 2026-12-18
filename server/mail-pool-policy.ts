// Spec file 04, row 185: mail connection pool policy. Pure: callers supply the clock and client state.

export const MAIL_IDLE_EVICT_MS = { imap: 90000, smtp: 60000 } as const;
export type MailProtocol = keyof typeof MAIL_IDLE_EVICT_MS;

/** An idle spare client is evicted only when it is not in use and idle strictly past its protocol limit. */
export function shouldEvictIdleSpare(client: {
  protocol: MailProtocol;
  idleSince: number;
  now: number;
  inUse: boolean;
}): boolean {
  if (client.inUse) return false;
  return client.now - client.idleSince > MAIL_IDLE_EVICT_MS[client.protocol];
}

export const POOL_GROWTH_FREEZE_MS = 120000;

/** Growth is frozen for 120000 ms after a failed attempt; allowed again strictly after the freeze. */
export function canGrowPool(state: { lastFailedAt: number | undefined; now: number }): boolean {
  if (state.lastFailedAt === undefined) return true;
  return state.now - state.lastFailedAt > POOL_GROWTH_FREEZE_MS;
}

/** A throttle rejection gives every waiting caller one notice with the retry delay. A negative delay is refused. */
export function throttleNoticesFor(
  waiterIds: string[],
  retryAfterMs: number,
): { waiterId: string; code: 'throttled'; retryAfterMs: number }[] {
  if (!Number.isFinite(retryAfterMs) || retryAfterMs < 0) throw new Error('Retry delay must be a non-negative number');
  return waiterIds.map((waiterId) => ({ waiterId, code: 'throttled' as const, retryAfterMs }));
}
