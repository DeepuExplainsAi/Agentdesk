// Spec file 01, section 6.1 rows 2 and 4: concurrent session slots and session TTL. Pure.
export const MAX_LIVE_SESSIONS = 4;
export const GRANT_TTL_MS = 60000;
export const MOVE_COALESCE_MS = 1000;

export class SessionSlots {
  private readonly held = new Set<string>();

  constructor(private readonly limit: number) {
    if (!Number.isInteger(limit) || limit < 1) throw new Error('Session limit must be a whole number of 1 or more');
  }

  get active() {
    return this.held.size;
  }

  acquire(sessionId: string): boolean {
    if (this.held.has(sessionId)) return true;
    if (this.held.size >= this.limit) return false;
    this.held.add(sessionId);
    return true;
  }

  release(sessionId: string) {
    this.held.delete(sessionId);
  }
}

/** A session that never connected expires after the grant TTL. A connected session does not expire here. */
export function unconnectedExpired(createdAt: number, now: number, connected: boolean): boolean {
  return !connected && now - createdAt > GRANT_TTL_MS;
}
