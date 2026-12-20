// Spec file 01, section 7 (Vault Injection Rules, row 21), check (1): secure input needs a top-level HTTPS page.

/** True only for a parseable https: URL. Plain http, file:, about: and unparseable values are refused. */
export function isSecureInputUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks (2) and (3) of Vault Injection Rules: the password field is in the top-level frame, and its form does not
 * submit with GET (which would put the fields in the query string). Returns the refusal text, or null when allowed.
 */
export function secureFormProblem(facts: { inTopFrame: boolean; method: string }): string | null {
  if (!facts.inTopFrame) return 'Secure input must be in the top-level page';
  if (facts.method.trim().toLowerCase() === 'get') return 'Secure input form must not submit with GET';
  return null;
}
