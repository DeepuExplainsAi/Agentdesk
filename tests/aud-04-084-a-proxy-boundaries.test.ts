import { it, expect } from 'vitest';
import { proxyHeaderTimeoutMs, initializeFrameOk, choosePort, PROXY_BOUNDS } from '../server/loopback-proxy-bounds';

// AUD-04-084-A: loopback proxy boundaries not already held in oauth-proxy-limits.ts. POST tool requests get a 300000 ms
// header timeout; GET and DELETE get 30000 ms. The initialize frame is capped at 65536 bytes. The proxy binds the saved
// port when it is free and otherwise an ephemeral port (0).
it('names the proxy boundary values', () => {
  expect(PROXY_BOUNDS).toEqual({ postHeaderMs: 300_000, getDeleteHeaderMs: 30_000, initializeFrameBytes: 65_536 });
});

it('uses 300000 ms for POST and 30000 ms for GET and DELETE header timeouts', () => {
  expect(proxyHeaderTimeoutMs('POST')).toBe(300_000);
  expect(proxyHeaderTimeoutMs('GET')).toBe(30_000);
  expect(proxyHeaderTimeoutMs('DELETE')).toBe(30_000);
});

it('caps the initialize frame at 65536 bytes', () => {
  expect(initializeFrameOk(65_536)).toBe(true);
  expect(initializeFrameOk(65_537)).toBe(false);
});

it('binds the saved port when it is free and an ephemeral port otherwise', () => {
  expect(choosePort(7001, () => true)).toBe(7001);
  expect(choosePort(7001, () => false)).toBe(0);
  expect(choosePort(undefined, () => true)).toBe(0);
});
