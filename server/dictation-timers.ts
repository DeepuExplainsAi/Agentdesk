// AUD-01-103-A: cloud dictation timers. Pure: the caller supplies the times.
export const DICTATION_TIMING = { connectMs: 15_000, idleMs: 15_000, finalCommitMs: 10_000, quietEndMs: 1_500 } as const;

export function endOfUtterance(lastVoiceAt: number, now: number): boolean {
  return now - lastVoiceAt >= DICTATION_TIMING.quietEndMs;
}

export function finalCommitExpired(commitRequestedAt: number, now: number): boolean {
  return now - commitRequestedAt >= DICTATION_TIMING.finalCommitMs;
}
