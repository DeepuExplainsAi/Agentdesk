// AUD-03-127-A: update service phases Checking, Downloading, Downloaded, Installing and Idle. Each transition is explicit;
// cancellation returns to Idle; any other jump is refused.
import { describe, it, expect } from 'vitest';
import { UPDATE_PHASES, nextUpdatePhase } from '../desktop/update-phase';

describe('update phases', () => {
  it('has the five spec phases', () => {
    expect(UPDATE_PHASES).toEqual(['idle', 'checking', 'downloading', 'downloaded', 'installing']);
  });

  it('runs the happy path from idle to installing and back to idle', () => {
    let p = nextUpdatePhase('idle', 'check');
    expect(p).toBe('checking');
    p = nextUpdatePhase(p, 'update-found');
    expect(p).toBe('downloading');
    p = nextUpdatePhase(p, 'download-complete');
    expect(p).toBe('downloaded');
    p = nextUpdatePhase(p, 'install');
    expect(p).toBe('installing');
    p = nextUpdatePhase(p, 'install-finished');
    expect(p).toBe('idle');
  });

  it('returns to idle when no update is found', () => {
    expect(nextUpdatePhase('checking', 'no-update')).toBe('idle');
  });

  it('returns to idle on cancellation from any working phase', () => {
    expect(nextUpdatePhase('checking', 'cancel')).toBe('idle');
    expect(nextUpdatePhase('downloading', 'cancel')).toBe('idle');
    expect(nextUpdatePhase('downloaded', 'cancel')).toBe('idle');
  });

  it('refuses a jump that skips a phase', () => {
    expect(() => nextUpdatePhase('idle', 'install')).toThrow(/Invalid update phase/);
    expect(() => nextUpdatePhase('checking', 'install')).toThrow(/Invalid update phase/);
  });
});
