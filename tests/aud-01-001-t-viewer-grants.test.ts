import { it, expect } from 'vitest';
import { ViewerGrants, GRANT_TTL_MS, RECONNECT_GRACE_MS } from '../server/viewer-grants';

// Spec file 01, section 6.1 row 2: the remote screen proxy handshake uses a 60 s grant TTL and allows a 60 s
// reconnect grace. A grant is redeemed once.
it('uses the spec values', () => {
  expect(GRANT_TTL_MS).toBe(60000);
  expect(RECONNECT_GRACE_MS).toBe(60000);
});

it('a grant redeems once within 60 s', () => {
  const g = new ViewerGrants();
  const token = g.issue('session-1', 0);
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(g.redeem(token, 59999)).toBe('ok');
  expect(g.redeem(token, 60000)).toBe('used');
});

it('an unredeemed grant expires at 60 s', () => {
  const g = new ViewerGrants();
  const token = g.issue('session-2', 0);
  expect(g.redeem(token, 60000)).toBe('expired');
});

it('an unknown token is refused', () => {
  const g = new ViewerGrants();
  expect(g.redeem('nope', 0)).toBe('unknown');
});

it('reconnect is allowed within 60 s of disconnect and refused after', () => {
  const g = new ViewerGrants();
  expect(g.canReconnect(1000, 1000 + RECONNECT_GRACE_MS)).toBe(true);
  expect(g.canReconnect(1000, 1000 + RECONNECT_GRACE_MS + 1)).toBe(false);
});
