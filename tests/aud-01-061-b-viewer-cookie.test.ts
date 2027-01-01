import { it, expect } from 'vitest';
import { viewerCookieOptions } from '../server/viewer-cookie';

// Spec file 01 row 2 (AUD-01-061): the viewer session cookie is SameSite=Strict for same-site use. Cross-site use
// is allowed only over a secure transport (HTTPS or a tunnel), as SameSite=None; Secure. Cross-site plain HTTP is refused.
it('same-site viewer cookies are Strict; Secure only over HTTPS or a tunnel', () => {
  expect(viewerCookieOptions({ crossSite: false, secureTransport: false })).toEqual({
    ok: true,
    sameSite: 'Strict',
    secure: false,
  });
  expect(viewerCookieOptions({ crossSite: false, secureTransport: true })).toEqual({
    ok: true,
    sameSite: 'Strict',
    secure: true,
  });
});

it('cross-site viewer cookies are SameSite=None and Secure over HTTPS or a tunnel', () => {
  expect(viewerCookieOptions({ crossSite: true, secureTransport: true })).toEqual({
    ok: true,
    sameSite: 'None',
    secure: true,
  });
});

it('refuses a cross-site viewer cookie over plain HTTP', () => {
  expect(viewerCookieOptions({ crossSite: true, secureTransport: false })).toEqual({ ok: false });
});
