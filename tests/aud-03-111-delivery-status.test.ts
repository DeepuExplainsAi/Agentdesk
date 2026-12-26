import { it, expect } from 'vitest';
import { DELIVERY_STATUSES, isSettledDelivery, transitionDelivery, canTransitionDelivery } from '../server/delivery-status';

// Spec file 03 row "Mailbox Delivery Status" (AUD-03-111): the set is Queued, Starting, Running, Completed,
// Failed, Interrupted, Cancelled. Ingestion enters Queued; the drain scheduler lock moves to Starting; a
// provider session accepting the turn moves to Running; the four settled states are permanent.

it('the status set is exactly the seven named states', () => {
  expect([...DELIVERY_STATUSES]).toEqual(['queued', 'starting', 'running', 'completed', 'failed', 'interrupted', 'cancelled']);
});

it('the happy path is queued, starting, running, completed', () => {
  expect(canTransitionDelivery('queued', 'starting')).toBe(true);
  expect(canTransitionDelivery('starting', 'running')).toBe(true);
  expect(canTransitionDelivery('running', 'completed')).toBe(true);
  expect(transitionDelivery('queued', 'starting')).toBe('starting');
});

it('a queued delivery cannot skip to running or completed', () => {
  expect(canTransitionDelivery('queued', 'running')).toBe(false);
  expect(canTransitionDelivery('queued', 'completed')).toBe(false);
  expect(() => transitionDelivery('queued', 'completed')).toThrow(/queued.*completed/);
});

it('a starting or running delivery can settle as failed, interrupted or cancelled', () => {
  for (const to of ['failed', 'interrupted', 'cancelled'] as const) {
    expect(canTransitionDelivery('starting', to)).toBe(true);
    expect(canTransitionDelivery('running', to)).toBe(true);
  }
  expect(canTransitionDelivery('queued', 'cancelled')).toBe(true);
});

it('settled states are permanent: no transition leaves them', () => {
  for (const from of ['completed', 'failed', 'interrupted', 'cancelled'] as const) {
    expect(isSettledDelivery(from)).toBe(true);
    for (const to of DELIVERY_STATUSES) expect(canTransitionDelivery(from, to)).toBe(false);
  }
  expect(isSettledDelivery('queued')).toBe(false);
  expect(isSettledDelivery('running')).toBe(false);
});

it('a status that is not in the set is refused', () => {
  expect(canTransitionDelivery('queued', 'pending' as never)).toBe(false);
  expect(() => transitionDelivery('pending' as never, 'starting')).toThrow();
});
