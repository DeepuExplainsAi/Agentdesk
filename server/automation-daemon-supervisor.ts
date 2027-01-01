// AUD-01-034-A: timing rules for supervising the bundled automation daemon. Pure: the caller supplies the clock and
// the socket probe result. The spawn and the native socket are live parts and are not here.
export const DAEMON_TIMING = { pollMs: 200, startupTimeoutMs: 20_000, orphanWaitMs: 2_000 } as const;

/** A ready socket wins at any time up to the deadline; without one, the start fails at startupTimeoutMs. */
export function daemonReadiness(input: { elapsedMs: number; socketReady: boolean }): 'waiting' | 'ready' | 'timeout' {
  if (input.socketReady) return 'ready';
  return input.elapsedMs >= DAEMON_TIMING.startupTimeoutMs ? 'timeout' : 'waiting';
}

export function orphanCleanupDue(input: { exitedAt: number; now: number }): boolean {
  return input.now - input.exitedAt >= DAEMON_TIMING.orphanWaitMs;
}
