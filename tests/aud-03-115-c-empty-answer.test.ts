import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { causeOfError, failoverDecision, emptyAnswerError } from '../server/failover-causes';

// Spec file 03 row 249 (AUD-03-115-C): an empty answer is a failover-eligible turn failure. A provider call that finishes
// without any text is classified as the empty cause and the backup cascade moves to the next candidate.
it('an empty answer is classified as the empty cause with a public message', () => {
  const error = emptyAnswerError();
  expect(causeOfError(error)).toBe('empty');
  expect(error.message).toContain('empty answer');
});

it('the empty cause fails over and reverts nothing and does not halt', () => {
  expect(failoverDecision('empty')).toEqual({ failover: true, revertWithinMs: null, halt: false });
});

it('the cascade raises the empty answer after the account slot is released and before it returns', () => {
  const source = readFileSync(new URL('../server/providers.ts', import.meta.url), 'utf8');
  // AUD-04-040-B adds a silent retry between the release and the throw; the order is still release, then throw.
  expect(source).toMatch(/providerCooldown\.release\(slot\);[\s\S]*?if \(!emitted && !signal\.aborted\) throw emptyAnswerError\(\);/);
  expect(source).toContain("import { causeOfError, emptyAnswerError, failoverDecision } from './failover-causes';");
});
