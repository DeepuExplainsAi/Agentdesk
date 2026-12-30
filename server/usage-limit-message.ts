// Spec file 04 row 033: explicit usage-limit messages that activate the usage limit gate. Pure.
const USAGE_LIMIT_PATTERNS = [
  /plan (?:spend )?limit/i,
  /weekly (?:usage )?limit/i,
  /session limit/i,
  /rolling window (?:usage )?limit/i,
];

export function isUsageLimitMessage(text: string): boolean {
  return USAGE_LIMIT_PATTERNS.some((p) => p.test(text));
}
