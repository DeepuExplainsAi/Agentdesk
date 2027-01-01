import { it, expect } from 'vitest';
import { OAUTH_TIMINGS, needsRefresh, authFailureSignal } from '../server/oauth-refresh';

// Spec file 01 row 101 (AUD-01-101): tokens refresh proactively 60 seconds before expiry (10 s token, 45 s refresh and
// 5 s revocation timeouts); a 401 or 403 from an MCP server becomes a JSON-RPC -32001 signal that starts browser
// re-authentication.
it('the timings match the spec', () => {
  expect(OAUTH_TIMINGS).toEqual({ refreshAheadMs: 60000, tokenTimeoutMs: 10000, refreshTimeoutMs: 45000, revocationTimeoutMs: 5000 });
});

it('a token refreshes once it is within 60 seconds of expiry', () => {
  expect(needsRefresh(100000, 39999)).toBe(false);
  expect(needsRefresh(100000, 40000)).toBe(true);
  expect(needsRefresh(100000, 120000)).toBe(true);
});

it('401 and 403 become the -32001 re-authentication signal; other statuses do not', () => {
  expect(authFailureSignal(401)).toEqual({ code: -32001, message: 'Browser re-authentication required' });
  expect(authFailureSignal(403)).toEqual({ code: -32001, message: 'Browser re-authentication required' });
  expect(authFailureSignal(200)).toBeNull();
  expect(authFailureSignal(500)).toBeNull();
});
