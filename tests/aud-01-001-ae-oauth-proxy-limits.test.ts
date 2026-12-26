import { it, expect } from 'vitest';
import { OAUTH_PROXY_BODY_LIMIT, OAUTH_POST_TIMEOUT_MS, OAUTH_MAX_REDIRECTS, OAUTH_FORM_LIMIT, proxyBodyOk, redirectAllowed, formOk } from '../server/oauth-proxy-limits';

// Spec file 01, section 6.1 row 12: the MCP OAuth proxy caps request bodies at 4 MiB, times POST headers out at 300 s,
// allows at most 3 redirects, and the loopback callback caps form bodies at 16 KiB.
it('uses the spec caps', () => {
  expect(OAUTH_PROXY_BODY_LIMIT).toBe(4 * 1024 * 1024);
  expect(OAUTH_POST_TIMEOUT_MS).toBe(300000);
  expect(OAUTH_MAX_REDIRECTS).toBe(3);
  expect(OAUTH_FORM_LIMIT).toBe(16 * 1024);
});

it('a body of exactly 4 MiB passes; one byte more fails', () => {
  expect(proxyBodyOk(4 * 1024 * 1024)).toBe(true);
  expect(proxyBodyOk(4 * 1024 * 1024 + 1)).toBe(false);
});

it('allows 3 redirects and refuses the fourth', () => {
  expect(redirectAllowed(2)).toBe(true);
  expect(redirectAllowed(3)).toBe(false);
});

it('a callback form of 16 KiB passes; one byte more fails', () => {
  expect(formOk(16 * 1024)).toBe(true);
  expect(formOk(16 * 1024 + 1)).toBe(false);
});
