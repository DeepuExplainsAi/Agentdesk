// Spec file 04 (AUD-04-077-A): messaging gateway watchdog timing. Pure: callers pass the clock and the last event times.
export const GATEWAY_WATCHDOG = {
  keepAliveMs: 25_000,
  healthPollMs: 15_000,
  wireSilenceMs: 90_000,
  loopStallMs: 300_000,
  stallWindowMs: 3_600_000,
  stallTrip: 3,
  ackMs: 10_000,
  sendDeadlineMs: 300_000,
  historySyncStallMs: 120_000,
} as const;

export function keepAliveDue(lastSentAt: number, now: number): boolean {
  return now - lastSentAt >= GATEWAY_WATCHDOG.keepAliveMs;
}

export function healthPollDue(lastPollAt: number, now: number): boolean {
  return now - lastPollAt >= GATEWAY_WATCHDOG.healthPollMs;
}

/** True when the wire has been completely silent long enough to start disconnect recovery. */
export function wireSilenceDisconnect(input: { lastWireAt: number; now: number }): boolean {
  return input.now - input.lastWireAt >= GATEWAY_WATCHDOG.wireSilenceMs;
}

/** Counts message-loop stalls longer than 300 s. Three inside one hour is degraded, so messages are not dropped silently. */
export class LoopStallCounter {
  private readonly at: number[] = [];

  get stalls(): number {
    return this.at.length;
  }

  record(now: number, durationMs: number): 'ok' | 'degraded' {
    if (durationMs > GATEWAY_WATCHDOG.loopStallMs) this.at.push(now);
    const floor = now - GATEWAY_WATCHDOG.stallWindowMs;
    while (this.at.length > 0 && this.at[0] < floor) this.at.shift();
    return this.at.length >= GATEWAY_WATCHDOG.stallTrip ? 'degraded' : 'ok';
  }
}

export function ackExpired(input: { sentAt: number; ackedAt: number | undefined; now: number }): boolean {
  if (input.ackedAt !== undefined && input.ackedAt - input.sentAt <= GATEWAY_WATCHDOG.ackMs) return false;
  return input.now - input.sentAt >= GATEWAY_WATCHDOG.ackMs;
}

export function sendDeadlineExpired(input: { startedAt: number; now: number }): boolean {
  return input.now - input.startedAt >= GATEWAY_WATCHDOG.sendDeadlineMs;
}

export function historySyncStalled(input: { startedAt: number; now: number }): boolean {
  return input.now - input.startedAt >= GATEWAY_WATCHDOG.historySyncStallMs;
}
