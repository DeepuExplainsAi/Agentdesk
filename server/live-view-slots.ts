// AUD-01-032-A: live-view session capacity and WebSocket upgrade authorisation. Pure, in memory.
import { timingSafeEqual } from 'node:crypto';

export const LIVE_VIEW_LIMITS = { maxSessions: 4, unconnectedSlotMs: 60_000 } as const;

export class LiveViewSlots {
  private readonly slots = new Map<string, { openedAt: number; connected: boolean }>();

  /** Opens a slot for a session. A session id that already holds a slot is accepted again without using a new one. */
  acquire(sessionId: string, now: number): 'ok' | 'full' {
    if (this.slots.has(sessionId)) return 'ok';
    if (this.slots.size >= LIVE_VIEW_LIMITS.maxSessions) return 'full';
    this.slots.set(sessionId, { openedAt: now, connected: false });
    return 'ok';
  }

  /** A session whose socket closed gives its slot back. */
  release(sessionId: string): void {
    this.slots.delete(sessionId);
  }

  markConnected(sessionId: string): void {
    const s = this.slots.get(sessionId);
    if (s) s.connected = true;
  }

  /** Releases every slot that is still unconnected 60 seconds after it was opened. */
  sweep(now: number): void {
    for (const [id, s] of this.slots)
      if (!s.connected && now - s.openedAt >= LIVE_VIEW_LIMITS.unconnectedSlotMs) this.slots.delete(id);
  }

  count(): number {
    return this.slots.size;
  }
}

/** Upgrade check. The bearer token travels as the subprotocol entry "bearer.<token>". */
export function upgradeStatus(
  subprotocolHeader: string | undefined,
  expectedToken: string,
): { status: 101; protocol: string } | { status: 401 } {
  if (!subprotocolHeader || expectedToken.length === 0) return { status: 401 };
  const entry = subprotocolHeader
    .split(',')
    .map((p) => p.trim())
    .find((p) => p.startsWith('bearer.') && p.length > 'bearer.'.length);
  if (!entry) return { status: 401 };
  const presented = Buffer.from(entry.slice('bearer.'.length));
  const expected = Buffer.from(expectedToken);
  if (presented.length !== expected.length || !timingSafeEqual(presented, expected)) return { status: 401 };
  return { status: 101, protocol: entry };
}
