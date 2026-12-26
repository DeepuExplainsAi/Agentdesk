import { it, expect } from 'vitest';
import { RELAY_STOP_GRACE_MS, RELAY_DRAIN_MS, REPO_REQUEST_TIMEOUT_MS, REPO_CONNECT_TIMEOUT_MS, stopGraceExpired } from '../server/relay-timing';

// Spec file 01, section 6.1 row 13: the stdio MCP relay gives a 2 s stop grace and a 1 s drain; the source-hosting
// proxy allows 300 s per request and 20 s to connect.
it('uses the spec timings', () => {
  expect(RELAY_STOP_GRACE_MS).toBe(2000);
  expect(RELAY_DRAIN_MS).toBe(1000);
  expect(REPO_REQUEST_TIMEOUT_MS).toBe(300000);
  expect(REPO_CONNECT_TIMEOUT_MS).toBe(20000);
});

it('the stop grace ends after 2 s, not before', () => {
  expect(stopGraceExpired(0, 1999)).toBe(false);
  expect(stopGraceExpired(0, 2000)).toBe(true);
});
