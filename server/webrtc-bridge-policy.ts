// AUD-01-112-A: peer bridge timing, reconnect backoff, liveness and early event buffer. Pure.
export const BRIDGE_TIMING = {
  connectMs: 30_000,
  hostWaitMs: 60_000,
  backoffStartMs: 500,
  backoffMaxMs: 30_000,
  rpcDeadlineMs: 630_000,
  livenessMs: 30_000,
  livenessMissedLimit: 2,
  earlyFrames: 1_024,
  earlyBytes: 8_388_608,
} as const;

/** attempt 0 waits backoffStartMs; each retry doubles the wait up to backoffMaxMs. */
export function bridgeBackoffMs(attempt: number): number {
  const ms = BRIDGE_TIMING.backoffStartMs * 2 ** Math.min(attempt, 30);
  return Math.min(ms, BRIDGE_TIMING.backoffMaxMs);
}

export function livenessAction(missedIntervals: number): 'ok' | 'reconnect' {
  return missedIntervals >= BRIDGE_TIMING.livenessMissedLimit ? 'reconnect' : 'ok';
}

export class EarlyEventBuffer {
  private frames = 0;
  private bytes = 0;

  push(byteLength: number): 'ok' | 'full' | 'bytes-full' {
    if (this.frames >= BRIDGE_TIMING.earlyFrames) return 'full';
    if (this.bytes + byteLength > BRIDGE_TIMING.earlyBytes) return 'bytes-full';
    this.frames++;
    this.bytes += byteLength;
    return 'ok';
  }
}
