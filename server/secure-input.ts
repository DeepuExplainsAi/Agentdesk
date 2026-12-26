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

/**
 * Protected Secret State (row 22): true when the URL's query or path carries any of the secrets, as typed, percent-encoded,
 * or double-encoded. Empty secrets are ignored. Used to abort navigations while a secret is in the page.
 */
export function urlCarriesSecret(url: string, secrets: string[]): boolean {
  const forms = (secret: string) => {
    const once = encodeURIComponent(secret);
    return [secret, once, encodeURIComponent(once)];
  };
  let parsedTarget: string;
  try {
    const parsed = new URL(url);
    parsedTarget = parsed.search + parsed.pathname;
  } catch {
    return false;
  }
  // The raw text after the host also counts, so a secret typed with a space or # is still found.
  const rawTarget = url.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '');
  const targets = [parsedTarget, rawTarget];
  return secrets.some(
    (secret) =>
      secret.length > 0 && forms(secret).some((form) => targets.some((t) => t.includes(form))),
  );
}
