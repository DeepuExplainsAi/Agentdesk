// Spec file 01 (AUD-01-116-A): sustained machine alert state. Pure: the watchdog feeds one reading per 60 s.
// Fires after `sustainedReadings` consecutive readings above the threshold. Clears only when a reading falls more than
// `clearMarginPoints` below the threshold (hysteresis). A repeat fire is suppressed for `repeatSuppressMs`.
// Reading of the spec: "5% clear hysteresis" is read as 5 percentage points below the threshold.
export const ALERT = {
  sustainedReadings: 5,
  clearMarginPoints: 5,
  repeatSuppressMs: 24 * 60 * 60 * 1000,
} as const;

export type AlertState = { active: boolean; count: number; lastFiredAt: number | undefined };

export function createAlert(): AlertState {
  return { active: false, count: 0, lastFiredAt: undefined };
}

export function observeAlert(
  state: AlertState,
  reading: { value: number; threshold: number; now: number },
): { state: AlertState; fire: boolean } {
  const above = reading.value > reading.threshold;
  const count = above ? state.count + 1 : 0;
  if (state.active && reading.value < reading.threshold - ALERT.clearMarginPoints)
    return { state: { active: false, count: 0, lastFiredAt: state.lastFiredAt }, fire: false };
  if (state.active || count < ALERT.sustainedReadings) return { state: { ...state, count }, fire: false };
  const suppressed =
    state.lastFiredAt !== undefined && reading.now - state.lastFiredAt < ALERT.repeatSuppressMs;
  return {
    state: { active: true, count, lastFiredAt: suppressed ? state.lastFiredAt : reading.now },
    fire: !suppressed,
  };
}
