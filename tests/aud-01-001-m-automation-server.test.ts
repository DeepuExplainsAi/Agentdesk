import { it, expect } from 'vitest';
import { checkLocalRequest, AUTOMATION_BODY_LIMIT, newBearerToken } from '../server/local-request-guard';

// Spec file 01, section 6.1 row 6: the local automation control server binds 127.0.0.1, uses a 32-byte random
// URL-safe bearer token (constant-time compare), forbids any Origin header, and caps bodies at 32 KiB.
const base = {
  host: '127.0.0.1:4100',
  allowedHosts: ['127.0.0.1:4100'],
  allowedOrigins: [],
  method: 'POST',
  fetchSite: undefined,
  token: 'k'.repeat(43),
  expectedToken: 'k'.repeat(43),
  contentLength: 10,
  bodyLimit: AUTOMATION_BODY_LIMIT,
  forbidOrigin: true,
};

it('uses the 32 KiB automation body cap', () => {
  expect(AUTOMATION_BODY_LIMIT).toBe(32 * 1024);
});

it('refuses any request that carries an Origin header', () => {
  expect(checkLocalRequest({ ...base, origin: 'http://127.0.0.1:4100' })).toEqual({ ok: false, status: 403, reason: 'origin' });
  expect(checkLocalRequest({ ...base, origin: 'null' })).toEqual({ ok: false, status: 403, reason: 'origin' });
});

it('accepts a request with no Origin header and the right token', () => {
  expect(checkLocalRequest({ ...base })).toEqual({ ok: true });
});

it('a body over 32 KiB is refused', () => {
  expect(checkLocalRequest({ ...base, contentLength: 32 * 1024 + 1 })).toEqual({ ok: false, status: 413, reason: 'body' });
});

it('generates a 32-byte URL-safe bearer token', () => {
  const t = newBearerToken();
  expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(newBearerToken()).not.toBe(t);
});
