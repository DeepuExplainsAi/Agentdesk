// Spec file 01 row 88 (AUD-01-088): routine timer clamp, flow-link rule and the projection window. Pure.

export const ROUTINE_TIMER = {
  maxSleepMs: 60000,
  minRefireMs: 2000,
  windowMs: 7 * 24 * 60 * 60 * 1000,
  maxProjectedRuns: 400,
} as const;

/** Sleep until the earliest due run, clamped to [2 s, 60 s]. No due run means the maximum sleep. */
export function timerSleepMs(nextDueAt: number | null, now: number): number {
  if (nextDueAt === null) return ROUTINE_TIMER.maxSleepMs;
  return Math.min(ROUTINE_TIMER.maxSleepMs, Math.max(ROUTINE_TIMER.minRefireMs, nextDueAt - now));
}

/** A flow link carries output from one agent to a different agent. */
export function flowLinkAllowed(from: string, to: string): boolean {
  return from !== to;
}

/** Upcoming runs inside [now, now + 7 days), at most 400. Input times are in ascending order. */
export function projectRunWindow(times: number[], now: number): number[] {
  const end = now + ROUTINE_TIMER.windowMs;
  return times
    .filter((t) => t >= now && t < end)
    .slice(0, ROUTINE_TIMER.maxProjectedRuns);
}
