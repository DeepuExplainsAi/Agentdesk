// Spec file 01 row 2 (AUD-01-061): viewer session cookie attributes. Pure.
// Same-site viewers get SameSite=Strict. Cross-site viewers need a secure transport (HTTPS or a tunnel) and get
// SameSite=None with Secure. Cross-site over plain HTTP is refused.
export type ViewerCookie = { ok: true; sameSite: 'Strict' | 'None'; secure: boolean } | { ok: false };

export function viewerCookieOptions(input: { crossSite: boolean; secureTransport: boolean }): ViewerCookie {
  if (!input.crossSite) return { ok: true, sameSite: 'Strict', secure: input.secureTransport };
  if (!input.secureTransport) return { ok: false };
  return { ok: true, sameSite: 'None', secure: true };
}
