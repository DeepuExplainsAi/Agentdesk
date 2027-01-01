// AUD-01-114-A: minimum-version enforcement. A running version below the forced minimum gets the mandatory update
// state (the blocking screen is live UI). At or above the minimum, the app runs.
import { describe, it, expect } from 'vitest';
import { minimumVersionGate } from '../desktop/minimum-version-gate';

describe('minimum-version gate', () => {
  it('is ok when the running version meets the forced minimum', () => {
    expect(minimumVersionGate({ running: '2.4.0', forcedMinimum: '2.4.0' })).toBe('ok');
    expect(minimumVersionGate({ running: '2.10.0', forcedMinimum: '2.9.9' })).toBe('ok');
  });

  it('requires a mandatory update below the forced minimum', () => {
    expect(minimumVersionGate({ running: '2.3.9', forcedMinimum: '2.4.0' })).toBe('mandatory-update');
  });

  it('is ok when no forced minimum is published', () => {
    expect(minimumVersionGate({ running: '2.3.9', forcedMinimum: null })).toBe('ok');
  });
});
