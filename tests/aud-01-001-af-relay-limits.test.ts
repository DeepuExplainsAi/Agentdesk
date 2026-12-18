import { it, expect } from 'vitest';
import { RELAY_MAX_SOCKETS, PROXY_AUTH_RETRY_CAP, PASSWORD_PIPE_POLL_MS, ACTION_TAP_REQUEST_LIMIT, ACTION_TAP_RESPONSE_LIMIT, relaySocketAllowed, proxyAuthRetryAllowed, actionTapOk } from '../server/relay-limits';

// Spec file 01, section 6.1 row 14: the SOCKS5 relay allows 256 sockets and 8 proxy auth retries; the password handoff
// pipe is polled every 500 ms; the Action-Tap caps requests at 1 MiB and responses at 32 MiB.
it('uses the spec values', () => {
  expect(RELAY_MAX_SOCKETS).toBe(256);
  expect(PROXY_AUTH_RETRY_CAP).toBe(8);
  expect(PASSWORD_PIPE_POLL_MS).toBe(500);
  expect(ACTION_TAP_REQUEST_LIMIT).toBe(1024 * 1024);
  expect(ACTION_TAP_RESPONSE_LIMIT).toBe(32 * 1024 * 1024);
});

it('admits 256 sockets and refuses the 257th', () => {
  expect(relaySocketAllowed(255)).toBe(true);
  expect(relaySocketAllowed(256)).toBe(false);
});

it('allows 8 auth retries and refuses the 9th', () => {
  expect(proxyAuthRetryAllowed(7)).toBe(true);
  expect(proxyAuthRetryAllowed(8)).toBe(false);
});

it('Action-Tap request and response bodies at the cap pass; one byte more fails', () => {
  expect(actionTapOk('request', 1024 * 1024)).toBe(true);
  expect(actionTapOk('request', 1024 * 1024 + 1)).toBe(false);
  expect(actionTapOk('response', 32 * 1024 * 1024)).toBe(true);
  expect(actionTapOk('response', 32 * 1024 * 1024 + 1)).toBe(false);
});
