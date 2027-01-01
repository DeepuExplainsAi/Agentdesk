// Spec file 04 (AUD-04-016-A): workspace readiness wait. Startup waits up to 120 s; past that it reports degraded timing
// diagnostics while still waiting for readiness. Pure: the caller passes the clock and the readiness flag.
export const WORKSPACE_WAIT_MS = 120_000;

export function workspaceWaitState(input: {
  startedAt: number;
  now: number;
  ready: boolean;
}): 'ready' | 'waiting' | 'degraded' {
  if (input.ready) return 'ready';
  return input.now - input.startedAt >= WORKSPACE_WAIT_MS ? 'degraded' : 'waiting';
}
