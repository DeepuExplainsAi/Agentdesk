import { it, expect } from 'vitest';
import { checkScriptResult, SCRIPT_RESULT_MAX_BYTES } from '../server/script-limits';

// Spec file 04: an evaluated script result is capped at 1,048,576 bytes (UTF-8).
// Decision: a result over the cap is refused, not truncated.
it('accepts a result at 1048576 bytes and refuses one more byte', () => {
  expect(SCRIPT_RESULT_MAX_BYTES).toBe(1048576);
  expect(checkScriptResult('a'.repeat(1048576))).toBe(1048576);
  expect(() => checkScriptResult('a'.repeat(1048577))).toThrow(/1048576 bytes/);
});

it('measures UTF-8 bytes, so multi-byte text reaches the cap sooner', () => {
  // 349526 three-byte characters is 1048578 bytes: refused.
  expect(() => checkScriptResult('€'.repeat(349526))).toThrow(/1048576 bytes/);
  // 349525 three-byte characters is 1048575 bytes: accepted.
  expect(checkScriptResult('€'.repeat(349525))).toBe(1048575);
});
