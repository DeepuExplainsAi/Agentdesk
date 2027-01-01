// Spec file 04 row (AUD-04-076), slice A: protocol disconnect status mapping for the messaging link. Pure.
export const DISCONNECT_TIMING = { startMs: 2000, maxMs: 30000, stableResetMs: 60000, linkWaitMs: 180000 } as const;

export type DisconnectContext = {
  pairing: boolean;
  pairingElapsedMs: number;
  restartsUsed: number;
  stableUptimeMs: number;
  attempt: number;
};

export type DisconnectAction =
  | { kind: 'logged-out'; invalidateKeys: true; haltReconnect: true; relink: true }
  | { kind: 'halt'; guidance: 'configuration' }
  | { kind: 'yield' }
  | { kind: 'pairing-restart' }
  | { kind: 'pairing-fail' }
  | { kind: 'backoff'; delayMs: number }
  | { kind: 'none' };

/** Exponential reconnect delay: 2,000 ms doubling to a 30,000 ms cap; 60 s of stable uptime restarts the curve at zero. */
export function reconnectDelayMs(attempt: number, stableUptimeMs: number): number {
  const steps = stableUptimeMs >= DISCONNECT_TIMING.stableResetMs ? 0 : attempt;
  return Math.min(DISCONNECT_TIMING.maxMs, DISCONNECT_TIMING.startMs * 2 ** steps);
}

export function disconnectAction(code: number, ctx: DisconnectContext): DisconnectAction {
  switch (code) {
    case 401:
      return { kind: 'logged-out', invalidateKeys: true, haltReconnect: true, relink: true };
    case 403:
    case 411:
      return { kind: 'halt', guidance: 'configuration' };
    case 440:
      return { kind: 'yield' };
    case 408:
      if (ctx.pairing) {
        const linkOpen = ctx.pairingElapsedMs < DISCONNECT_TIMING.linkWaitMs;
        return ctx.restartsUsed < 1 && linkOpen ? { kind: 'pairing-restart' } : { kind: 'pairing-fail' };
      }
      return { kind: 'backoff', delayMs: reconnectDelayMs(ctx.attempt, ctx.stableUptimeMs) };
    case 428:
    case 500:
    case 503:
    case 515:
      return { kind: 'backoff', delayMs: reconnectDelayMs(ctx.attempt, ctx.stableUptimeMs) };
    default:
      return { kind: 'none' };
  }
}
