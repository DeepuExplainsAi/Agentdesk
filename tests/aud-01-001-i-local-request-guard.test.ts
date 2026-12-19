import { it, expect } from 'vitest';
import { checkLocalRequest, SETUP_PORTAL_BODY_LIMIT } from '../server/local-request-guard';

// Spec file 01, section 6 (line 188) and row 9 (line 202): every HTTP listener enforces Host validation, CSRF header
// checks (Origin and fetch-site), constant-time token verification, and bounded body limits. The setup portal
// limit is 4 KiB.
const base = {
  host: '127.0.0.1:3917',
  allowedHosts: ['127.0.0.1:3917', 'localhost:3917'],
  allowedOrigins: ['http://127.0.0.1:3917'],
  method: 'POST',
  origin: 'http://127.0.0.1:3917',
  fetchSite: 'same-origin',
  token: 'x'.repeat(32),
  expectedToken: 'x'.repeat(32),
  contentLength: 100,
  bodyLimit: SETUP_PORTAL_BODY_LIMIT,
};

it('uses the 4 KiB setup portal limit', () => {
  expect(SETUP_PORTAL_BODY_LIMIT).toBe(4096);
});

it('accepts a same-origin request with the right token', () => {
  expect(checkLocalRequest(base)).toEqual({ ok: true });
});

it('refuses an unknown Host header (DNS rebinding)', () => {
  expect(checkLocalRequest({ ...base, host: 'evil.test:3917' })).toEqual({ ok: false, status: 421, reason: 'host' });
});

it('refuses a cross-site POST by Origin or fetch-site', () => {
  expect(checkLocalRequest({ ...base, origin: 'https://evil.test' })).toEqual({ ok: false, status: 403, reason: 'origin' });
  expect(checkLocalRequest({ ...base, fetchSite: 'cross-site' })).toEqual({ ok: false, status: 403, reason: 'fetch-site' });
});

it('does not check Origin on a safe GET', () => {
  expect(checkLocalRequest({ ...base, method: 'GET', origin: 'https://evil.test' })).toEqual({ ok: true });
});

it('refuses a wrong or missing token in constant time', () => {
  expect(checkLocalRequest({ ...base, token: 'y'.repeat(32) })).toEqual({ ok: false, status: 401, reason: 'token' });
  expect(checkLocalRequest({ ...base, token: undefined })).toEqual({ ok: false, status: 401, reason: 'token' });
  expect(checkLocalRequest({ ...base, token: 'short' })).toEqual({ ok: false, status: 401, reason: 'token' });
});

it('refuses a body over the limit', () => {
  expect(checkLocalRequest({ ...base, contentLength: 4097 })).toEqual({ ok: false, status: 413, reason: 'body' });
  expect(checkLocalRequest({ ...base, contentLength: 4096 })).toEqual({ ok: true });
});
