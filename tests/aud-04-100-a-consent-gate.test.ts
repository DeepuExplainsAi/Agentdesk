import { it, expect } from 'vitest';
import { ConsentGate, CONSENT_TIMEOUT_MS } from '../server/consent-gate';

// AUD-04-100-A: with "Ask on this computer" active, a remote desktop request holds as pending on the host.
// No explicit human confirmation within 30000 ms refuses it, attributed to the timeout.
it('the consent window is 30000 ms', () => {
  expect(CONSENT_TIMEOUT_MS).toBe(30_000);
});

it('without the policy a request is approved at once', () => {
  const gate = new ConsentGate();
  expect(gate.request({ id: 'r1', now: 0, askOnThisComputer: false })).toBe('approved');
  expect(gate.status('r1')).toBe('approved');
});

it('with the policy a request is pending until a human confirms', () => {
  const gate = new ConsentGate();
  expect(gate.request({ id: 'r1', now: 0, askOnThisComputer: true })).toBe('pending');
  expect(gate.confirm('r1', 29_999)).toBe('approved');
  expect(gate.status('r1')).toBe('approved');
});

it('no confirmation within 30 seconds refuses the request with timeout attribution', () => {
  const gate = new ConsentGate();
  gate.request({ id: 'r1', now: 0, askOnThisComputer: true });
  expect(gate.sweep(29_999)).toEqual([]);
  expect(gate.sweep(30_000)).toEqual(['r1']);
  expect(gate.status('r1')).toBe('refused');
  expect(gate.refusalReason('r1')).toBe('timeout');
});

it('a late confirmation after the window does not approve the request', () => {
  const gate = new ConsentGate();
  gate.request({ id: 'r1', now: 0, askOnThisComputer: true });
  expect(gate.confirm('r1', 30_000)).toBe('refused');
  expect(gate.status('r1')).toBe('refused');
  expect(gate.refusalReason('r1')).toBe('timeout');
});

it('a human decline refuses the request with a declined reason', () => {
  const gate = new ConsentGate();
  gate.request({ id: 'r1', now: 0, askOnThisComputer: true });
  gate.decline('r1');
  expect(gate.status('r1')).toBe('refused');
  expect(gate.refusalReason('r1')).toBe('declined');
});
