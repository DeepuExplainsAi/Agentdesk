// Spec file 01 (AUD-01-114-A): minimum-version enforcement. A running version below the upstream forced minimum gets the
// mandatory update state; the blocking screen is the live UI part. No forced minimum published means the app runs.
import { compareVersions } from '../server/tool-resolution';

export function minimumVersionGate(input: {
  running: string;
  forcedMinimum: string | null;
}): 'ok' | 'mandatory-update' {
  if (input.forcedMinimum === null) return 'ok';
  return compareVersions(input.running, input.forcedMinimum) >= 0 ? 'ok' : 'mandatory-update';
}
