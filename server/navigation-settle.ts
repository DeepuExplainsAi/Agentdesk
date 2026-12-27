// AUD-04-068-A: navigation timeouts, failure classification, paint nudges, settle windows and frame reads. Pure helpers.

export const DOM_QUIET_MS = 150;
export const NETWORK_QUIET_MS = 100;
export const SETTLE_BUSY_MAX_MS = 800;
export const SETTLE_POLL_MS = 25;
export const FRAME_DEPTH_LIMIT = 8;

export function navigationTimeoutMs(kind: 'standard' | 'agent_open'): number {
  return kind === 'agent_open' ? 30_000 : 10_000;
}

export function classifyNavigationFailure(state: { committed: boolean }): 'committed_timeout' | 'pre_commit_failure' {
  return state.committed ? 'committed_timeout' : 'pre_commit_failure';
}

/** Paint nudge n (0-based) waits 250 * 2^n ms, capped at 2000 ms. */
export function paintNudgeDelayMs(attempt: number): number {
  return Math.min(250 * 2 ** attempt, 2_000);
}

export function frameReadable(frame: { depth: number; gone: boolean; navigated: boolean }): boolean {
  return !frame.gone && !frame.navigated && frame.depth <= FRAME_DEPTH_LIMIT;
}
