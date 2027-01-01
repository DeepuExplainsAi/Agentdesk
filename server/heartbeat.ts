// AUD-04-059-A: socket heartbeat and ready-state deadline. Pure: the caller supplies the clock and the pong state.
export const HEARTBEAT = { pingEveryMs: 30_000, pongWithinMs: 10_000, readyWithinMs: 15_000 } as const;

export function heartbeatAction(input: {
  now: number;
  lastPongAt: number;
  pingSentAt: number | undefined;
}): 'none' | 'ping' | 'abort' {
  if (input.pingSentAt !== undefined) {
    return input.now - input.pingSentAt >= HEARTBEAT.pongWithinMs ? 'abort' : 'none';
  }
  return input.now - input.lastPongAt >= HEARTBEAT.pingEveryMs ? 'ping' : 'none';
}

export function readyDeadlineExpired(input: { startedAt: number; now: number; ready: boolean }): boolean {
  if (input.ready) return false;
  return input.now - input.startedAt >= HEARTBEAT.readyWithinMs;
}
