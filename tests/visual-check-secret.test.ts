import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The on-screen visual check must not carry a fixed password. It reads one from the environment
// and skips with one clear message when the variable is not set.
it('visual-check reads its password from the environment, with no literal secret', () => {
  const src = readFileSync('scripts/r19-21/visual-check.mts', 'utf8');
  expect(src).not.toContain('visual-check-pass-1234');
  expect(src).toContain('process.env.VISUAL_CHECK_PASSWORD');
  expect(src).toContain('VISUAL_CHECK_PASSWORD is not set');
});
