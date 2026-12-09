import { it, expect } from 'vitest';
import { releaseRowProblems } from '../scripts/r19-21/release-audit.mts';

// The on-screen check passes only when the release row names the owner as actor, the provider id as
// target, an allowed decision, and a time inside the run.
const start = 1_000;
const good = {
  actor: 'owner-1',
  action: 'runner.lease.released',
  target: 'runner-x',
  decision: 'allowed',
  created_at: 2_000,
};

it('accepts exactly one release row that matches the owner, provider, decision and run window', () => {
  expect(
    releaseRowProblems([good], { owner: 'owner-1', provider: 'runner-x', startedAt: start }),
  ).toEqual([]);
});

it('names each mismatch: wrong actor, wrong target, wrong decision, time before the run, or no row', () => {
  const opts = { owner: 'owner-1', provider: 'runner-x', startedAt: start };
  expect(releaseRowProblems([{ ...good, actor: 'someone-else' }], opts).join(' ')).toMatch(/actor/);
  expect(releaseRowProblems([{ ...good, target: 'runner-y' }], opts).join(' ')).toMatch(/target/);
  expect(releaseRowProblems([{ ...good, decision: 'denied' }], opts).join(' ')).toMatch(/decision/);
  expect(releaseRowProblems([{ ...good, created_at: 500 }], opts).join(' ')).toMatch(/time/);
  expect(releaseRowProblems([], opts).join(' ')).toMatch(/no release row/);
  expect(releaseRowProblems([good, good], opts).join(' ')).toMatch(/exactly one/);
});
