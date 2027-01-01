import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// AUD-04-040-B: the account loop in server/providers.ts uses the silent retry before an empty answer surfaces.
// The retry runs the same account loop again without the failover notice, and only then throws emptyAnswerError().
const source = readFileSync(new URL('../server/providers.ts', import.meta.url), 'utf8');

it('imports the silent retry policy', () => {
  expect(source).toContain("import { silentRetryAllowed } from './empty-answer-retry';");
});

it('retries silently once before the empty answer is raised', () => {
  const retry = source.indexOf('silentRetryAllowed(emptyRetries)');
  const throwAt = source.indexOf('throw emptyAnswerError();');
  expect(retry).toBeGreaterThan(0);
  expect(throwAt).toBeGreaterThan(retry);
  // The retry skips the failover notice.
  expect(source).toMatch(/if \(attempt\+\+ && !silentRetry\)/);
});
