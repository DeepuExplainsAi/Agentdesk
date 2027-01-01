// Spec file 00 row 140: OAuth app registration field checks. Pure. Limits come from the browser bounds.
import { BROWSER_BOUNDS } from './browser-bounds';

export type OAuthAppForm = { clientId: string; clientSecret: string; scopes: string };
export type OAuthAppCheck = { ok: true } | { ok: false; field: keyof OAuthAppForm };

export function oauthAppFormAllowed(form: OAuthAppForm): OAuthAppCheck {
  if (form.clientId.length === 0 || form.clientId.length > BROWSER_BOUNDS.oauthClientIdChars)
    return { ok: false, field: 'clientId' };
  if (form.clientSecret.length > BROWSER_BOUNDS.secretChars) return { ok: false, field: 'clientSecret' };
  if (form.scopes.length > BROWSER_BOUNDS.scopeChars) return { ok: false, field: 'scopes' };
  return { ok: true };
}
