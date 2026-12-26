import { it, expect } from 'vitest';
import { backupCandidates } from '../server/provider-holds';

// Spec file 01 row 84 (AUD-01-084): the usage-limit cascade moves to a backup model. With no backup models set, the
// backup is the same provider's next configured model (list order after the primary, wrapping around).
const primary = { provider: 'p1', model: 'm2' };

it('uses the agent-configured backup models when any are set', () => {
  const configured = [{ provider: 'p2', model: 'x' }];
  expect(backupCandidates(primary, configured, ['m1', 'm2', 'm3'])).toEqual([primary, ...configured]);
});

it('with no backup set, the next models of the same provider follow the primary, wrapping around', () => {
  expect(backupCandidates(primary, [], ['m1', 'm2', 'm3'])).toEqual([
    primary,
    { provider: 'p1', model: 'm3' },
    { provider: 'p1', model: 'm1' },
  ]);
});

it('a single-model provider has no same-provider backup', () => {
  expect(backupCandidates({ provider: 'p1', model: 'only' }, [], ['only'])).toEqual([
    { provider: 'p1', model: 'only' },
  ]);
});
