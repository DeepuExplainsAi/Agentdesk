// AUD-04-065-A: live browser view stream slots. Pure bookkeeping; the caller supplies the clock.

export const MAX_LIVE_STREAMS = 4;
export const RESERVATION_MS = 60_000;

export type ReserveResult = { ok: true } | { ok: false; status: 429; code: 'resource_limit' };
export type ConnectResult = { ok: true } | { ok: false; code: 'expired' | 'unknown' };

export class StreamSlots {
  // id -> reservation expiry (unconnected) or null once connected
  private readonly slots = new Map<string, number | null>();

  reserve(id: string, now: number): ReserveResult {
    if (this.slots.size >= MAX_LIVE_STREAMS) return { ok: false, status: 429, code: 'resource_limit' };
    this.slots.set(id, now + RESERVATION_MS);
    return { ok: true };
  }

  connect(id: string, now: number): ConnectResult {
    if (!this.slots.has(id)) return { ok: false, code: 'unknown' };
    const expiry = this.slots.get(id);
    if (expiry !== null && expiry !== undefined && now >= expiry) {
      this.slots.delete(id);
      return { ok: false, code: 'expired' };
    }
    this.slots.set(id, null);
    return { ok: true };
  }

  /** Removes unconnected reservations whose window has closed. Returns the ids removed. */
  sweep(now: number): string[] {
    const removed: string[] = [];
    for (const [id, expiry] of this.slots) {
      if (expiry !== null && now >= expiry) {
        this.slots.delete(id);
        removed.push(id);
      }
    }
    return removed;
  }

  release(id: string): void {
    this.slots.delete(id);
  }

  activeCount(): number {
    return this.slots.size;
  }
}
