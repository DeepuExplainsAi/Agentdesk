// AUD-04-067-A: limits for the page inspector's verification scan before a snapshot fails or times out. Pure helpers.

export const VERIFY_MAX_FRAMES = 12;
export const VERIFY_CHECK_BUDGET_MS = 1_000;
export const VERIFY_TOTAL_WAIT_MS = 15_000;
export const VERIFY_POLL_MS = 1_000;

export function framesToScan(frameCount: number): number {
  return Math.min(frameCount, VERIFY_MAX_FRAMES);
}

export function waitLimitMs(kind: 'interactive' | 'non_interactive' | 'click_transition'): number {
  if (kind === 'non_interactive') return 3_000;
  if (kind === 'click_transition') return 6_000;
  return VERIFY_TOTAL_WAIT_MS;
}
