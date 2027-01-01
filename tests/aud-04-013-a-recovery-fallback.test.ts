// AUD-04-013-A: recovery window failure fallback. The window must report ready within 15,000 ms; otherwise the native
// fallback dialog offers Retry, Export diagnostics and Quit.
import { describe, it, expect } from 'vitest';
import { RECOVERY_READY_MS, recoveryFallbackState, FALLBACK_ACTIONS } from '../desktop/recovery-fallback';

describe('recovery window fallback', () => {
  it('waits 15,000 ms for readiness', () => {
    expect(RECOVERY_READY_MS).toBe(15_000);
  });

  it('is waiting before the timeout and fallback at the timeout', () => {
    expect(recoveryFallbackState({ openedAt: 0, now: 14_999, ready: false })).toBe('waiting');
    expect(recoveryFallbackState({ openedAt: 0, now: 15_000, ready: false })).toBe('fallback');
  });

  it('is ready when the window reports ready', () => {
    expect(recoveryFallbackState({ openedAt: 0, now: 20_000, ready: true })).toBe('ready');
  });

  it('offers Retry, Export diagnostics and Quit', () => {
    expect(FALLBACK_ACTIONS).toEqual(['Retry', 'Export diagnostics', 'Quit']);
  });
});
