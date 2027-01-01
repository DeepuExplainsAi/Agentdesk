import { it, expect } from 'vitest';
import { clampScriptTimeout, SCRIPT_TIMEOUT_MAX_MS } from '../server/script-limits';

// Spec file 04: injected browser script execution times out at 120,000 ms.
// Decision: a longer requested timeout is clamped to the cap; a non-positive or non-finite one is refused.
it('clamps a requested timeout to 120000 ms at the boundary and one over', () => {
  expect(SCRIPT_TIMEOUT_MAX_MS).toBe(120000);
  expect(clampScriptTimeout(120000)).toBe(120000);
  expect(clampScriptTimeout(120001)).toBe(120000);
  expect(clampScriptTimeout(5000)).toBe(5000);
});

it('refuses a zero, negative or non-finite timeout', () => {
  expect(() => clampScriptTimeout(0)).toThrow(/timeout/i);
  expect(() => clampScriptTimeout(-5)).toThrow(/timeout/i);
  expect(() => clampScriptTimeout(Number.NaN)).toThrow(/timeout/i);
});
