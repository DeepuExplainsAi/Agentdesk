// Spec file 01, section 7.2 (AUD-01-081): a lane may drain only when none of the 16 ordered holds applies.
import { firstPreflightHold } from './turn-scheduler';

export function laneMayDrain(active: ReadonlySet<string>): boolean {
  return firstPreflightHold(active) === null;
}
