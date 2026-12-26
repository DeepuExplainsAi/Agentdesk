import { it, expect } from 'vitest';
import { DISPATCH_STATES, canMoveDispatch, recoverDispatchOnRestart } from '../server/dispatch-state';

// Spec file 04 (Run Termination States, AUD-04-088-A): outbound webhook and message dispatch states are pending, sending,
// sent, failed and uncertain. A dispatch that was sending when the host restarted cannot be known to have arrived, so it
// becomes uncertain. Uncertain can be resolved to sent or failed. Sent and failed are final.
it('declares the five dispatch states', () => {
  expect([...DISPATCH_STATES]).toEqual(['pending', 'sending', 'sent', 'failed', 'uncertain']);
});

it('moves pending to sending and sending to sent, failed or uncertain', () => {
  expect(canMoveDispatch('pending', 'sending')).toBe(true);
  expect(canMoveDispatch('sending', 'sent')).toBe(true);
  expect(canMoveDispatch('sending', 'failed')).toBe(true);
  expect(canMoveDispatch('sending', 'uncertain')).toBe(true);
});

it('resolves uncertain to sent or failed and keeps sent and failed final', () => {
  expect(canMoveDispatch('uncertain', 'sent')).toBe(true);
  expect(canMoveDispatch('uncertain', 'failed')).toBe(true);
  expect(canMoveDispatch('sent', 'pending')).toBe(false);
  expect(canMoveDispatch('failed', 'sending')).toBe(false);
  expect(canMoveDispatch('pending', 'sent')).toBe(false);
});

it('marks a dispatch that was sending at restart as uncertain and leaves the others', () => {
  expect(recoverDispatchOnRestart('sending')).toBe('uncertain');
  expect(recoverDispatchOnRestart('pending')).toBe('pending');
  expect(recoverDispatchOnRestart('sent')).toBe('sent');
  expect(recoverDispatchOnRestart('uncertain')).toBe('uncertain');
});
