import { it, expect } from 'vitest';
import { checkScriptSource, SCRIPT_SOURCE_MAX_CHARS } from '../server/script-limits';

// Spec file 04: injected browser script source is capped at 20,000 characters.
// Decision: a source longer than the cap is refused, not truncated (truncating code would change its meaning).
it('accepts a source at 20000 characters and refuses 20001', () => {
  expect(SCRIPT_SOURCE_MAX_CHARS).toBe(20000);
  expect(checkScriptSource('a'.repeat(20000))).toBe(20000);
  expect(() => checkScriptSource('a'.repeat(20001))).toThrow(/20000 characters/);
});

it('counts characters, not bytes', () => {
  // 10000 two-byte characters is 10000 characters and 20000 bytes: accepted.
  expect(checkScriptSource('é'.repeat(10000))).toBe(10000);
});
