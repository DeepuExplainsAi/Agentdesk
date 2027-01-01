import { it, expect } from 'vitest';
import { reclaimDecisions, RECLAIM_SWEEP_MS, PROBE_IDLE_MS, PROVIDER_IDLE_MS, SLOW_BOOT_IDLE_MS } from '../server/idle-reclaim';

// Spec file 00 row 303 (AUD-01-097): a sweep every 60 s closes unassigned probe clients after 60 s, active provider
// clients after 10 min idle, and slow-boot runtimes after 30 min idle. Decision: the limit is reached at its exact
// value (idle for 60 s is "after 60 s"). A busy client is never reclaimed.
it('uses the spec values', () => {
  expect(RECLAIM_SWEEP_MS).toBe(60000);
  expect(PROBE_IDLE_MS).toBe(60000);
  expect(PROVIDER_IDLE_MS).toBe(600000);
  expect(SLOW_BOOT_IDLE_MS).toBe(1800000);
});

it('closes an unassigned probe client once it has been idle 60 s, not before', () => {
  const probe = { id: 'p1', kind: 'probe' as const, assigned: false, busy: false, lastUsedAt: 0 };
  expect(reclaimDecisions([probe], 59999)).toEqual([]);
  expect(reclaimDecisions([probe], 60000)).toEqual([{ id: 'p1', reason: 'probe-idle' }]);
});

it('keeps an assigned probe client', () => {
  const probe = { id: 'p1', kind: 'probe' as const, assigned: true, busy: false, lastUsedAt: 0 };
  expect(reclaimDecisions([probe], 600000)).toEqual([]);
});

it('closes an idle provider client after 10 min, not before, and never while busy', () => {
  const idle = { id: 'c1', kind: 'provider' as const, assigned: true, busy: false, lastUsedAt: 0 };
  const busy = { id: 'c2', kind: 'provider' as const, assigned: true, busy: true, lastUsedAt: 0 };
  expect(reclaimDecisions([idle, busy], 599999)).toEqual([]);
  expect(reclaimDecisions([idle, busy], 600000)).toEqual([{ id: 'c1', reason: 'provider-idle' }]);
});

it('closes a slow-boot runtime after 30 min idle', () => {
  const boot = { id: 'r1', kind: 'slow-boot' as const, assigned: true, busy: false, lastUsedAt: 0 };
  expect(reclaimDecisions([boot], 1799999)).toEqual([]);
  expect(reclaimDecisions([boot], 1800000)).toEqual([{ id: 'r1', reason: 'slow-boot-idle' }]);
});
