// AUD-01-096-A: cloud business messenger rules. Pure.
export const MESSENGER = {
  replyWindowMs: 24 * 3_600_000,
  cacheMessages: 200,
  backoffMinMs: 2_000,
  backoffMaxMs: 60_000,
} as const;

/** Replies are allowed while the last customer message is less than 24 hours old. */
export function replyWindowOpen(lastCustomerMessageAt: number | undefined, now: number): boolean {
  if (lastCustomerMessageAt === undefined) return false;
  return now - lastCustomerMessageAt < MESSENGER.replyWindowMs;
}

export function parseApproval(text: string): 'approve' | 'deny' | null {
  const word = text.trim().toLowerCase();
  if (word === '1' || word === 'approve' || word === 'yes') return 'approve';
  if (word === '2' || word === 'deny' || word === 'no') return 'deny';
  return null;
}

/** attempt 0 waits 2 s; each attempt doubles the wait up to 60 s. */
export function deliveryBackoffMs(attempt: number): number {
  return Math.min(MESSENGER.backoffMaxMs, MESSENGER.backoffMinMs * 2 ** Math.min(attempt, 30));
}
