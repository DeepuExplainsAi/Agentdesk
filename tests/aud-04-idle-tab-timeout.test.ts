import { it, expect } from 'vitest';
import { BROWSER_IDLE_UNLOAD_MS } from '../server/browser';

// Spec file 04, section 4 (Script Evaluation and Sleep Bounds): idle background tabs automatically sleep
// after 900,000 milliseconds (15 minutes).
it('idle background tabs unload after 900,000 milliseconds', () => {
  expect(BROWSER_IDLE_UNLOAD_MS).toBe(900000);
});
