// Spec file 01 row 030: reconnect and connect timing for the egress channel. Pure: the caller supplies the clock.
export const EGRESS_TIMING = { backoffStartMs: 1_000, backoffMaxMs: 60_000, healthyResetMs: 30_000, connectMs: 20_000 } as const;

/** 1 s on the first retry, doubling per attempt, capped at 60 s. */
export function egressReconnectDelayMs(attempt: number): number {
  return Math.min(EGRESS_TIMING.backoffStartMs * 2 ** attempt, EGRESS_TIMING.backoffMaxMs);
}

export function egressHealthyReset(input: { healthySince: number; now: number }): boolean {
  return input.now - input.healthySince >= EGRESS_TIMING.healthyResetMs;
}

export function egressConnectTimedOut(input: { startedAt: number; now: number }): boolean {
  return input.now - input.startedAt >= EGRESS_TIMING.connectMs;
}
