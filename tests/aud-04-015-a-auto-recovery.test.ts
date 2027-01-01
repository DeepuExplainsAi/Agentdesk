// AUD-04-015-A: auto-update recovery vs halt. With auto-download on and no recorded loop for this failing version,
// recovery applies the matching release and records the loop version. Otherwise startup halts.
import { describe, it, expect } from 'vitest';
import { autoRecoveryAction, recordLoopVersion } from '../server/auto-recovery';
import { defaultStartAttempts } from '../server/start-attempts';

describe('auto-update recovery vs halt', () => {
  it('recovers automatically when auto-download is on and no loop is recorded', () => {
    expect(autoRecoveryAction({ autoDownloadEnabled: true, suspectedLoopVersion: null, failingVersion: '2.4.0' })).toBe(
      'auto-recover',
    );
  });

  it('recovers when the recorded loop is a different version', () => {
    expect(autoRecoveryAction({ autoDownloadEnabled: true, suspectedLoopVersion: '2.3.0', failingVersion: '2.4.0' })).toBe(
      'auto-recover',
    );
  });

  it('halts when the recorded loop already matches the failing version', () => {
    expect(autoRecoveryAction({ autoDownloadEnabled: true, suspectedLoopVersion: '2.4.0', failingVersion: '2.4.0' })).toBe(
      'halt',
    );
  });

  it('halts when auto-download is off', () => {
    expect(autoRecoveryAction({ autoDownloadEnabled: false, suspectedLoopVersion: null, failingVersion: '2.4.0' })).toBe(
      'halt',
    );
  });

  it('records the loop version in the start attempts record', () => {
    const s = recordLoopVersion(defaultStartAttempts('2.3.0'), '2.4.0');
    expect(s.suspectedLoopVersion).toBe('2.4.0');
    expect(s.appVersion).toBe('2.3.0');
  });
});
