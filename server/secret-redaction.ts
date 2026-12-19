// Spec file 00 row 134 (AUD-01-044): a process-wide redaction engine for per-agent secret values.
const values = new Set<string>();

export function registerSecretValue(value: string) {
  if (value.length === 0) throw new Error('Secret value must not be empty');
  values.add(value);
}

export function clearSecretValues() {
  values.clear();
}

/** Replaces every registered value in the text. The longest values are replaced first. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const value of [...values].sort((a, b) => b.length - a.length)) out = out.split(value).join('[redacted]');
  return out;
}
