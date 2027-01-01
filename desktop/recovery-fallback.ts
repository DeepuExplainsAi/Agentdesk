// Spec file 04 (AUD-04-013-A): recovery window failure fallback. If the recovery window is not ready within 15,000 ms,
// the native fallback dialog replaces it. The dialog itself is the live desktop part. Pure timer decision.
export const RECOVERY_READY_MS = 15_000;
export const FALLBACK_ACTIONS = ['Retry', 'Export diagnostics', 'Quit'] as const;

export function recoveryFallbackState(input: {
  openedAt: number;
  now: number;
  ready: boolean;
}): 'ready' | 'waiting' | 'fallback' {
  if (input.ready) return 'ready';
  return input.now - input.openedAt >= RECOVERY_READY_MS ? 'fallback' : 'waiting';
}
