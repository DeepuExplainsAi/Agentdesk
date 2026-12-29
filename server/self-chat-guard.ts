// AUD-04-078-A: self-chat burst guard timings. Pure.
export const SELF_CHAT = {
  bucketMs: 10_000,
  retainMs: 6 * 3_600_000,
  pauseMs: 600_000,
  pairingTtlMs: 3_600_000,
} as const;

export function bucketStart(at: number): number {
  return Math.floor(at / SELF_CHAT.bucketMs) * SELF_CHAT.bucketMs;
}

export function bucketRetained(bucketAt: number, now: number): boolean {
  return now - bucketAt <= SELF_CHAT.retainMs;
}

/** Ingestion stays paused until this time after the rate threshold was exceeded. */
export function pausedUntil(exceededAt: number, now: number): number {
  return Math.max(exceededAt, now) + SELF_CHAT.pauseMs;
}

export function pairingExpired(requestedAt: number, now: number): boolean {
  return now - requestedAt >= SELF_CHAT.pairingTtlMs;
}
