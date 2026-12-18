import { it, expect } from 'vitest';
import { arbitrateSlots, firstPreflightHold, PREFLIGHT_HOLDS } from '../server/turn-scheduler';

// Spec file 01, section 7.2: global slot arbitration (human-first, then oldest; unbounded when null) and the
// 16 ordered pre-flight holds (the first matching hold keeps the lane queued).
it('lists the 16 pre-flight holds in spec order', () => {
  expect(PREFLIGHT_HOLDS).toEqual([
    'providers-not-ready',
    'drain-running',
    'active-turn',
    'provider-turn',
    'one-turn',
    'channel-turn',
    'task-limit',
    'endpoint-reload',
    'provider-start',
    'compaction',
    'usage-limit',
    'sign-in',
    'machine',
    'channel',
    'stopped-turn',
    'pending-runtime',
  ]);
  expect(PREFLIGHT_HOLDS).toHaveLength(16);
});

it('returns the first hold in order that applies', () => {
  expect(firstPreflightHold(new Set(['compaction', 'drain-running']))).toBe('drain-running');
  expect(firstPreflightHold(new Set(['sign-in', 'pending-runtime']))).toBe('sign-in');
  expect(firstPreflightHold(new Set())).toBeNull();
});

it('starts a human lane ahead of agent lanes, then oldest first', () => {
  const waiting = [
    { id: 'routine-old', origin: 'routine', queuedAt: 1 },
    { id: 'agent-mid', origin: 'agent', queuedAt: 5 },
    { id: 'human-new', origin: 'human', queuedAt: 9 },
    { id: 'human-old', origin: 'human', queuedAt: 2 },
  ] as const;
  const picked = arbitrateSlots([...waiting], { slots: 3, active: [] });
  expect(picked.map((l) => l.id)).toEqual(['human-old', 'human-new', 'routine-old']);
});

it('respects the slot limit and treats null as unbounded', () => {
  const waiting = [
    { id: 'a', origin: 'agent', queuedAt: 1 },
    { id: 'b', origin: 'agent', queuedAt: 2 },
  ] as const;
  expect(arbitrateSlots([...waiting], { slots: 1, active: [{ awaitingHumanAnswer: false }] })).toEqual([]);
  expect(arbitrateSlots([...waiting], { slots: null, active: [] }).map((l) => l.id)).toEqual(['a', 'b']);
});

it('a lane waiting only for a human answer frees its slot for peers', () => {
  const waiting = [{ id: 'a', origin: 'agent', queuedAt: 1 }] as const;
  const picked = arbitrateSlots([...waiting], { slots: 1, active: [{ awaitingHumanAnswer: true }] });
  expect(picked.map((l) => l.id)).toEqual(['a']);
});
