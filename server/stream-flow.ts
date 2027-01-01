// AUD-04-065-B: flow control for one live browser view viewer. Pure bookkeeping; the caller supplies the clock.

export const WRITE_BUFFER_MAX = 4_194_304;
export const MAX_FRAMES_IN_FLIGHT = 4;
export const ACK_DEADLINE_MS = 1_000;
export const LAG_UNACKED_LIMIT = 120;
export const LAG_REMEMBERED_LIMIT = 4_096;

interface Frame {
  seq: number;
  bytes: number;
}

export type CloseDecision = { close: false } | { close: true; code: 1000; reason: 'fell_behind' };

export class ViewerFlow {
  private readonly queue: Frame[] = [];
  private readonly inFlight = new Map<number, { bytes: number; deadline: number }>();
  private remembered = 0;

  enqueue(seq: number, bytes: number, now: number): { ok: true } | { ok: false; code: 'buffer_full' } {
    if (this.pendingBytes() + bytes > WRITE_BUFFER_MAX) return { ok: false, code: 'buffer_full' };
    this.queue.push({ seq, bytes });
    this.pump(now);
    return { ok: true };
  }

  ack(seq: number, now: number): boolean {
    const removed = this.inFlight.delete(seq);
    if (removed) this.pump(now);
    return removed;
  }

  inFlightSeqs(): number[] {
    return [...this.inFlight.keys()];
  }

  overdue(now: number): number[] {
    return [...this.inFlight].filter(([, f]) => now >= f.deadline).map(([seq]) => seq);
  }

  closeDecision(): CloseDecision {
    const unacked = this.queue.length + this.inFlight.size;
    if (unacked > LAG_UNACKED_LIMIT || this.remembered > LAG_REMEMBERED_LIMIT) {
      return { close: true, code: 1000, reason: 'fell_behind' };
    }
    return { close: false };
  }

  private pump(now: number): void {
    while (this.inFlight.size < MAX_FRAMES_IN_FLIGHT && this.queue.length > 0) {
      const next = this.queue.shift()!;
      this.inFlight.set(next.seq, { bytes: next.bytes, deadline: now + ACK_DEADLINE_MS });
      this.remembered++;
    }
  }

  private pendingBytes(): number {
    let total = 0;
    for (const f of this.queue) total += f.bytes;
    for (const f of this.inFlight.values()) total += f.bytes;
    return total;
  }
}
