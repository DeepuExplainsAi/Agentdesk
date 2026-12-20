// Spec file 01, section 7 (Vault Injection Rules, row 21), check (1): secure input needs a top-level HTTPS page.

/** True only for a parseable https: URL. Plain http, file:, about: and unparseable values are refused. */
export function isSecureInputUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}
