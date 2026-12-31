import { it, expect } from 'vitest';
import { codeHostSkipReason, offlineNoticeMerges, CODE_HOST_SKIP } from '../server/code-host-skips';

// Spec file 04 row (AUD-04-087), slice A: deterministic skip gates for inbound code-host webhook events, in the order
// filter, self, chain, refused. Self window 3,600,000 ms; chain: 3 runs on the same item inside 600,000 ms halts; offline
// notices within 120,000 ms merge.
const base = {
  now: 10_000_000,
  event: { branch: 'main', title: 'Fix build', labels: ['ci'], actorIsBot: false, itemId: 'PR-1' },
  filter: { branch: 'main', titleIncludes: 'build', label: 'ci', botOnly: false },
  causedByOwnOutputAt: undefined as number | undefined,
  recentRunsOnItem: [] as number[],
  refused: false,
};

it('the windows match the spec', () => {
  expect(CODE_HOST_SKIP).toEqual({ selfMs: 3_600_000, chainMs: 600_000, chainRuns: 3, offlineMs: 120_000 });
});

it('an event that passes every gate is not skipped', () => {
  expect(codeHostSkipReason(base)).toBeNull();
});

it('filter mismatches skip on branch, title, label or bot', () => {
  expect(codeHostSkipReason({ ...base, event: { ...base.event, branch: 'dev' } })).toBe('filter');
  expect(codeHostSkipReason({ ...base, event: { ...base.event, title: 'Docs' } })).toBe('filter');
  expect(codeHostSkipReason({ ...base, event: { ...base.event, labels: [] } })).toBe('filter');
  expect(codeHostSkipReason({ ...base, filter: { ...base.filter, botOnly: true } })).toBe('filter');
});

it('an event caused by own output inside one hour is skipped; older own output is not', () => {
  expect(codeHostSkipReason({ ...base, causedByOwnOutputAt: base.now - 3_600_000 })).toBe('self');
  expect(codeHostSkipReason({ ...base, causedByOwnOutputAt: base.now - 3_600_001 })).toBeNull();
});

it('three runs on the same item inside ten minutes halt the chain; two do not', () => {
  const inside = base.now - 600_000;
  expect(codeHostSkipReason({ ...base, recentRunsOnItem: [inside + 1, inside + 2, inside + 3] })).toBe('chain');
  expect(codeHostSkipReason({ ...base, recentRunsOnItem: [inside + 1, inside + 2] })).toBeNull();
  expect(codeHostSkipReason({ ...base, recentRunsOnItem: [inside - 1, inside + 2, inside + 3] })).toBeNull();
});

it('a policy or pause refusal skips last, after the other gates', () => {
  expect(codeHostSkipReason({ ...base, refused: true })).toBe('refused');
  expect(codeHostSkipReason({ ...base, refused: true, event: { ...base.event, branch: 'dev' } })).toBe('filter');
});

it('consecutive offline notices merge within 120,000 ms', () => {
  expect(offlineNoticeMerges(1000, 1000 + 120_000)).toBe(true);
  expect(offlineNoticeMerges(1000, 1000 + 120_001)).toBe(false);
});
