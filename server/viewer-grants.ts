// Spec file 01, section 6.1 row 2: remote screen proxy handshake grants. Pure, in memory.
import { randomBytes } from 'node:crypto';

export const GRANT_TTL_MS = 60000;
export const RECONNECT_GRACE_MS = 60000;

type Grant = { sessionId: string; expiresAt: number; redeemed: boolean };

export class ViewerGrants {
  private readonly grants = new Map<string, Grant>();

  issue(sessionId: string, now: number): string {
    const token = randomBytes(32).toString('base64url');
    this.grants.set(token, { sessionId, expiresAt: now + GRANT_TTL_MS, redeemed: false });
    return token;
  }

  redeem(token: string, now: number): 'ok' | 'used' | 'expired' | 'unknown' {
    const g = this.grants.get(token);
    if (!g) return 'unknown';
    if (g.redeemed) return 'used';
    if (now >= g.expiresAt) return 'expired';
    g.redeemed = true;
    return 'ok';
  }

  canReconnect(disconnectedAt: number, now: number): boolean {
    return now - disconnectedAt <= RECONNECT_GRACE_MS;
  }
}
