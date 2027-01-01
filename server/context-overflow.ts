// Spec file 04 row 039: context-length-exceeded provider errors. Pure.
const OVERFLOW_PATTERNS = [
  /context[ _-]?length[ _-]?exceeded/i,
  /maximum context length/i,
  /prompt is too long/i,
  /context window (?:is )?exceeded/i,
];

export function isContextOverflowText(text: string): boolean {
  return OVERFLOW_PATTERNS.some((p) => p.test(text));
}

/** One emergency compaction per overflow; if the overflow returns after it, give fresh-session guidance. */
export function contextOverflowAction(
  errorText: string,
  compactionsTried: number,
): 'none' | 'emergency-compact' | 'fresh-session-guidance' {
  if (!isContextOverflowText(errorText)) return 'none';
  return compactionsTried < 1 ? 'emergency-compact' : 'fresh-session-guidance';
}
