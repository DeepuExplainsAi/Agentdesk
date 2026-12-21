// Spec file 01 row 100 (AUD-01-100): ACP model discovery limits and its single-permit probe lock.
import { LaunchGate } from './launch-gate';

export const ACP_PROBE = {
  permits: 1,
  budgetMs: 5000,
  closeCleanupMs: 1000,
  retryMs: 250,
  retries: 2,
} as const;

/** Each ACP discovery query holds this lock, so queries run one at a time. */
export function acpProbeLock(): LaunchGate {
  return new LaunchGate(ACP_PROBE.permits);
}
