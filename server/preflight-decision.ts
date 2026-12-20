// Spec file 01, section 7.2 (AUD-01-081): a lane may drain only when none of the 16 ordered holds applies.
import { firstPreflightHold } from './turn-scheduler';

export function laneMayDrain(active: ReadonlySet<string>): boolean {
  return firstPreflightHold(active) === null;
}

/** The holds that apply to a queued lane now. Each name is one of the 16 ordered holds in turn-scheduler.ts. */
export function preflightHolds(state: {
  conversationActive: boolean;
  providerHeld: boolean;
  previewPending: boolean;
  compacting: boolean;
}): Set<string> {
  const holds = new Set<string>();
  if (state.conversationActive) holds.add('active-turn');
  if (state.providerHeld) holds.add('provider-start');
  if (state.previewPending) holds.add('pending-runtime');
  if (state.compacting) holds.add('compaction');
  return holds;
}
