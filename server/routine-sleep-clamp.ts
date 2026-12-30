// Spec file 01 row 273 (AUD-01-088): the routine timer sleep clamp. Pure.
// It sleeps until the earliest due time, clamped to 60 seconds, and keeps a 2,000 ms gap between refires.
export const ROUTINE_MAX_SLEEP_MS = 60_000;
export const ROUTINE_MIN_REFIRE_GAP_MS = 2_000;

export function routineSleepMs(input: { now: number; nextDueAt: number | null; lastFiredAt?: number | null }): number {
  if (input.nextDueAt === null) return ROUTINE_MAX_SLEEP_MS;
  let wait = Math.max(0, input.nextDueAt - input.now);
  if (input.lastFiredAt !== undefined && input.lastFiredAt !== null) {
    const sinceFire = input.now - input.lastFiredAt;
    if (sinceFire < ROUTINE_MIN_REFIRE_GAP_MS) wait = Math.max(wait, ROUTINE_MIN_REFIRE_GAP_MS - sinceFire);
  }
  return Math.min(ROUTINE_MAX_SLEEP_MS, wait);
}
