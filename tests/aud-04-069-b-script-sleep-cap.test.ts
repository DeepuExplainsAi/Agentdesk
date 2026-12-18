import { it, expect } from 'vitest';
import { clampScriptSleep, SCRIPT_SLEEP_MAX_MS } from '../server/script-limits';

// Spec file 04 (Script Evaluation and Sleep Bounds): injected browser scripts cap sleep calls at 25,000 ms.
// Decision: a sleep longer than the cap is clamped to the cap; a negative or non-finite sleep is refused.
it('caps the sleep at 25000 ms at the boundary and one over', () => {
  expect(SCRIPT_SLEEP_MAX_MS).toBe(25000);
  expect(clampScriptSleep(25000)).toBe(25000);
  expect(clampScriptSleep(25001)).toBe(25000);
  expect(clampScriptSleep(1000)).toBe(1000);
  expect(clampScriptSleep(0)).toBe(0);
});

it('refuses a negative or non-finite sleep', () => {
  expect(() => clampScriptSleep(-1)).toThrow(/sleep/i);
  expect(() => clampScriptSleep(Number.NaN)).toThrow(/sleep/i);
  expect(() => clampScriptSleep(Infinity)).toThrow(/sleep/i);
});
