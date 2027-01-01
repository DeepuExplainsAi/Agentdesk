// AUD-04-060-A: WebSocket close code handling and home node degradation. Pure.
export const HOME_NODE_DEGRADED_MS = 1_800_000;

export type CloseAction = 'fresh-ticket' | 'backoff-not-credential' | 'default';

export function closeCodeAction(code: number): CloseAction {
  if (code === 1003 || code === 1008 || code === 1009) return 'fresh-ticket';
  if (code === 1013) return 'backoff-not-credential';
  return 'default';
}

/** True when failures have lasted longer than 30 minutes since the first failure. */
export function homeNodeDegraded(failingSince: number, now: number): boolean {
  return now - failingSince > HOME_NODE_DEGRADED_MS;
}
