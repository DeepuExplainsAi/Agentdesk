import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Review finding 5: a failed E1 measurement exits nonzero and never reports NOT REPRODUCED.
const source = readFileSync('scripts/r19-21/batch25-e1-question-check.mts', 'utf8').replace(/\r\n/g, '\n');

it('ends with a nonzero exit when the measurement or a criterion failed', () => {
  expect(source).toContain('process.exit(ok ? 0 : 1);');
  expect(source).toContain("if (!m) throw new Error('measurement failed");
});

it('never reports NOT REPRODUCED', () => {
  expect(source).not.toContain('NOT REPRODUCED');
});
