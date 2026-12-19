import { it, expect } from 'vitest';
import { setupPortalResponse, SETUP_PORTAL_CSP, SETUP_HEADER } from '../server/setup-portal';

// Spec file 01, row 9 (line 202): the headless setup portal sends a strict Content Security Policy, requires a custom
// setup header and same-origin POST validation, and caps the body at 4 KiB. The header name is a decision recorded in
// task_plan.md (the spec does not name it).
const token = 'P'.repeat(43);
const base = {
  host: '127.0.0.1:4300',
  allowedHosts: ['127.0.0.1:4300'],
  origin: undefined as string | undefined,
  fetchSite: 'same-origin',
  method: 'POST',
  setupHeader: token,
  portalToken: token,
  contentLength: 200,
};

it('sends a strict CSP and names the setup header', () => {
  expect(SETUP_PORTAL_CSP).toContain("default-src 'self'");
  expect(SETUP_PORTAL_CSP).toContain("object-src 'none'");
  expect(SETUP_PORTAL_CSP).toContain("frame-ancestors 'none'");
  expect(SETUP_HEADER).toBe('x-agentdesk-setup');
});

it('accepts a same-origin POST with the setup header and a body within 4 KiB', () => {
  const r = setupPortalResponse(base);
  expect(r.status).toBe(200);
  expect(r.headers['Content-Security-Policy']).toBe(SETUP_PORTAL_CSP);
});

it('refuses a POST without the setup header', () => {
  expect(setupPortalResponse({ ...base, setupHeader: undefined }).status).toBe(401);
});

it('refuses a cross-site POST', () => {
  expect(setupPortalResponse({ ...base, fetchSite: 'cross-site' }).status).toBe(403);
});

it('refuses a body of 4097 bytes and accepts 4096', () => {
  expect(setupPortalResponse({ ...base, contentLength: 4097 }).status).toBe(413);
  expect(setupPortalResponse({ ...base, contentLength: 4096 }).status).toBe(200);
});
