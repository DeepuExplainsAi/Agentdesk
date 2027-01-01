import { it, expect } from 'vitest';
import { createTurnGate } from '../server/turn-gate';

// Spec file 00, row 249 (Parallel Turn Drain Scheduler & Concurrency Gate): a host-wide turn limit,
// a folder write-exclusivity lock, and a browser exclusive-control lock.
it('caps host-wide concurrent turns and frees a slot on release', () => {
  const gate = createTurnGate({ maxTurns: 2 });
  const a = gate.tryEnter({ agentId: 'a' });
  const b = gate.tryEnter({ agentId: 'b' });
  expect(a && b).toBeTruthy();
  expect(gate.tryEnter({ agentId: 'c' })).toBeNull();
  a!.release();
  expect(gate.tryEnter({ agentId: 'c' })).not.toBeNull();
});

it('allows one writer per folder and refuses a second writer until release', () => {
  const gate = createTurnGate({ maxTurns: 10 });
  const first = gate.tryEnter({ agentId: 'a', folder: '/work/app' });
  expect(first).not.toBeNull();
  expect(gate.tryEnter({ agentId: 'b', folder: '/work/app' })).toBeNull();
  expect(gate.tryEnter({ agentId: 'b', folder: '/work/other' })).not.toBeNull();
  first!.release();
  expect(gate.tryEnter({ agentId: 'b', folder: '/work/app' })).not.toBeNull();
});

it('gives browser exclusive control to one agent at a time', () => {
  const gate = createTurnGate({ maxTurns: 10 });
  const control = gate.tryEnter({ agentId: 'a', browser: true });
  expect(gate.tryEnter({ agentId: 'b', browser: true })).toBeNull();
  control!.release();
  expect(gate.tryEnter({ agentId: 'b', browser: true })).not.toBeNull();
});

it('release is idempotent and does not free another holder\'s lock', () => {
  const gate = createTurnGate({ maxTurns: 1 });
  const first = gate.tryEnter({ agentId: 'a', folder: '/x' })!;
  first.release();
  const second = gate.tryEnter({ agentId: 'b', folder: '/x' })!;
  first.release();
  expect(gate.tryEnter({ agentId: 'c', folder: '/x' })).toBeNull();
  second.release();
});
