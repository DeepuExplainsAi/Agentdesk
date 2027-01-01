// Spec file 04 (AUD-04-063-A): remote host restart retry window, event payload bound and catch-up buffer. Pure.
export const HOST_STREAM = {
  retryWindowMs: 1_800_000,
  payloadBytes: 1_048_576,
  catchUpEvents: 1_000,
} as const;

/** Automatic reconnect retries continue for 30 minutes after the host announces its restart. */
export function restartRetryAllowed(input: { announcedAt: number; now: number }): boolean {
  return input.now - input.announcedAt < HOST_STREAM.retryWindowMs;
}

/** Holds the newest events for catch-up after a reconnect. Payloads over the byte bound are refused. */
export class HostEventBuffer {
  private events: string[] = [];

  get size(): number {
    return this.events.length;
  }

  push(payload: string): 'accepted' | 'too-large' {
    if (Buffer.byteLength(payload, 'utf8') > HOST_STREAM.payloadBytes) return 'too-large';
    this.events.push(payload);
    if (this.events.length > HOST_STREAM.catchUpEvents)
      this.events.splice(0, this.events.length - HOST_STREAM.catchUpEvents);
    return 'accepted';
  }

  drain(): string[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
