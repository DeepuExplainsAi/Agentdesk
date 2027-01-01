// Spec file 01 row 101 (AUD-01-101): OAuth token refresh timing and the auth-failure signal for MCP servers. Pure.

export const OAUTH_TIMINGS = {
  refreshAheadMs: 60000,
  tokenTimeoutMs: 10000,
  refreshTimeoutMs: 45000,
  revocationTimeoutMs: 5000,
} as const;

/** True when the access token expires within the refresh-ahead window. */
export function needsRefresh(expiresAt: number, now: number): boolean {
  return expiresAt - now <= OAUTH_TIMINGS.refreshAheadMs;
}

/** A 401 or 403 from an MCP server becomes a JSON-RPC -32001 signal that starts browser re-authentication. */
export function authFailureSignal(status: number): { code: number; message: string } | null {
  return status === 401 || status === 403
    ? { code: -32001, message: 'Browser re-authentication required' }
    : null;
}
