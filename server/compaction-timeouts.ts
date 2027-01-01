// AUD-04-053-A: compaction timeout family. Pure: the caller supplies elapsed time and the timeout instant.
export const COMPACTION_TIMEOUTS = {
  baseMs: 120_000,
  retryHorizonMs: 600_000, // 5 x base
  maxRunMs: 1_200_000, // 10 x base
  graceMs: 30_000, // 0.25 x base
} as const;

export function compactionRetryAllowed(elapsedMs: number): boolean {
  return elapsedMs < COMPACTION_TIMEOUTS.retryHorizonMs;
}

export function compactionRunExpired(elapsedMs: number): boolean {
  return elapsedMs >= COMPACTION_TIMEOUTS.maxRunMs;
}

export function compactionGraceExpired(input: { timedOutAt: number; now: number }): boolean {
  return input.now - input.timedOutAt >= COMPACTION_TIMEOUTS.graceMs;
}
