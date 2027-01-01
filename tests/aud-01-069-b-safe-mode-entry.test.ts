// AUD-01-069-B: which surface a start enters. Headless: three consecutive failures or a newer database enter the safe-mode
// listener. Desktop: the same conditions show the recovery window. Otherwise the normal boot runs.
import { describe, it, expect } from 'vitest';
import { safeModeEntryAction } from '../server/safe-mode-entry';

describe('safe-mode entry decision', () => {
  it('headless enters safe mode at three consecutive failures', () => {
    expect(safeModeEntryAction({ headless: true, consecutiveBootFailures: 3, newerDatabase: false })).toBe('safe-mode');
  });

  it('headless enters safe mode on a newer database', () => {
    expect(safeModeEntryAction({ headless: true, consecutiveBootFailures: 0, newerDatabase: true })).toBe('safe-mode');
  });

  it('desktop shows the recovery window on the same conditions', () => {
    expect(safeModeEntryAction({ headless: false, consecutiveBootFailures: 3, newerDatabase: false })).toBe(
      'recovery-window',
    );
    expect(safeModeEntryAction({ headless: false, consecutiveBootFailures: 0, newerDatabase: true })).toBe(
      'recovery-window',
    );
  });

  it('runs the normal boot below the threshold with no newer database', () => {
    expect(safeModeEntryAction({ headless: true, consecutiveBootFailures: 2, newerDatabase: false })).toBe('normal');
    expect(safeModeEntryAction({ headless: false, consecutiveBootFailures: 2, newerDatabase: false })).toBe('normal');
  });
});
