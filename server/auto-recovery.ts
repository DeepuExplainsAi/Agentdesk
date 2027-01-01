// Spec file 04 (AUD-04-015-A): auto-update recovery vs halt. With background auto-download on and the recorded loop version
// not already matching the failing newer version, startup fetches the matching release and records the loop version so a
// self-update crash loop cannot repeat. Otherwise startup halts and the caller shows the upgrade dialog. Pure.
import type { StartAttempts } from './start-attempts';

export function autoRecoveryAction(input: {
  autoDownloadEnabled: boolean;
  suspectedLoopVersion: string | null;
  failingVersion: string;
}): 'auto-recover' | 'halt' {
  if (!input.autoDownloadEnabled) return 'halt';
  return input.suspectedLoopVersion === input.failingVersion ? 'halt' : 'auto-recover';
}

export function recordLoopVersion(s: StartAttempts, failingVersion: string): StartAttempts {
  return { ...s, suspectedLoopVersion: failingVersion };
}
