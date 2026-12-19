// Spec file 01, section 6.1 row 12: MCP OAuth proxy and callback caps. Pure.
export const OAUTH_PROXY_BODY_LIMIT = 4 * 1024 * 1024;
export const OAUTH_POST_TIMEOUT_MS = 300000;
export const OAUTH_MAX_REDIRECTS = 3;
export const OAUTH_FORM_LIMIT = 16 * 1024;

export function proxyBodyOk(bytes: number): boolean {
  return bytes <= OAUTH_PROXY_BODY_LIMIT;
}

/** redirectsFollowed is how many redirects have been followed so far. */
export function redirectAllowed(redirectsFollowed: number): boolean {
  return redirectsFollowed < OAUTH_MAX_REDIRECTS;
}

export function formOk(bytes: number): boolean {
  return bytes <= OAUTH_FORM_LIMIT;
}
