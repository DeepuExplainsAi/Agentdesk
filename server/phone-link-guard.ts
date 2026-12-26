// Spec file 00 row 664 (AUD-00-245-C): loop-prevention guard for the phone-linked bridge. The bridge remembers the ids of
// messages it sent for 10 minutes, at most 1,000 at a time (the oldest is dropped first). An inbound message whose id is
// remembered is the bridge's own echo and must not be relayed again.
export const LOOP_GUARD_TTL_MS = 10 * 60_000;
export const LOOP_GUARD_CAPACITY = 1000;

export class LoopGuard {
  private sent = new Map<string, number>();

  remember(messageId: string, nowMs: number): void {
    if (!messageId) throw new Error('A message id is required');
    this.sent.delete(messageId);
    this.sent.set(messageId, nowMs);
    while (this.sent.size > LOOP_GUARD_CAPACITY) {
      const oldest = this.sent.keys().next().value as string;
      this.sent.delete(oldest);
    }
  }

  isOwnEcho(messageId: string, nowMs: number): boolean {
    if (!messageId) return false;
    const at = this.sent.get(messageId);
    if (at === undefined) return false;
    if (nowMs - at >= LOOP_GUARD_TTL_MS) {
      this.sent.delete(messageId);
      return false;
    }
    return true;
  }

  size(): number {
    return this.sent.size;
  }
}

// AUD-00-245-D: offline queue with a flush timer. Capacity and flush interval are required inputs; the spec names neither.
export class OfflineQueue<T = string> {
  readonly capacity: number;
  readonly flushIntervalMs: number;
  private items: T[] = [];
  private flushing = false;

  constructor(options: { capacity: number; flushIntervalMs: number }) {
    if (!Number.isInteger(options.capacity) || options.capacity < 1) throw new Error('Queue capacity must be a positive integer');
    if (!Number.isInteger(options.flushIntervalMs) || options.flushIntervalMs < 1)
      throw new Error('Flush interval must be a positive integer of milliseconds');
    this.capacity = options.capacity;
    this.flushIntervalMs = options.flushIntervalMs;
  }

  /** Returns how many older messages were dropped to make room. */
  enqueue(message: T): number {
    this.items.push(message);
    let dropped = 0;
    while (this.items.length > this.capacity) {
      this.items.shift();
      dropped++;
    }
    return dropped;
  }

  pending(): T[] {
    return [...this.items];
  }

  /** Sends in order; stops at the first failure and keeps that message and the rest queued. */
  async flush(send: (message: T) => Promise<void>): Promise<{ sent: number; remaining: number }> {
    if (this.flushing) return { sent: 0, remaining: this.items.length };
    this.flushing = true;
    let sent = 0;
    try {
      while (this.items.length > 0) {
        try {
          await send(this.items[0]);
        } catch {
          break;
        }
        this.items.shift();
        sent++;
      }
    } finally {
      this.flushing = false;
    }
    return { sent, remaining: this.items.length };
  }

  /** Runs flush on each interval. Returns a stop function that clears the timer. */
  startFlushTimer(
    send: (message: T) => Promise<void>,
    schedule: (fn: () => void, ms: number) => unknown = (fn, ms) => setInterval(fn, ms),
    cancel: (handle: any) => void = (handle) => clearInterval(handle),
  ): () => void {
    const handle = schedule(() => void this.flush(send), this.flushIntervalMs);
    return () => cancel(handle);
  }
}

// AUD-00-245-E: history pruning. The maximum age is a required input; the spec names no window. Records at or after the
// cutoff (now minus the maximum age) are kept; older ones are removed.
export function pruneHistory<T extends { at: number }>(
  records: T[],
  nowMs: number,
  maxAgeMs: number,
): { kept: T[]; removed: number } {
  if (!Number.isInteger(maxAgeMs) || maxAgeMs < 1) throw new Error('Maximum history age must be a positive integer of milliseconds');
  const cutoff = nowMs - maxAgeMs;
  const kept = records.filter((r) => r.at > cutoff);
  return { kept, removed: records.length - kept.length };
}
