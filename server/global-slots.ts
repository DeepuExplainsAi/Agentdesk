// Spec file 01, row 79 (AUD-01-079): host-wide turn slots across all agents. Null is unbounded.
import { arbitrateSlots } from './turn-scheduler';

/** Reads AGENTDESK_MAX_ACTIVE_DELIVERIES. Unset or empty means unbounded (null); otherwise a whole number of 1 or more. */
export function globalTurnSlots(env: NodeJS.ProcessEnv = process.env): number | null {
  const raw = env.AGENTDESK_MAX_ACTIVE_DELIVERIES;
  if (raw === undefined || raw.trim() === '') return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1)
    throw new Error('AGENTDESK_MAX_ACTIVE_DELIVERIES must be a whole number of 1 or more');
  return value;
}

/** True when one more turn may start: the arbiter grants a slot for it. */
export function mayStartTurn(slots: number | null, activeTurns: number): boolean {
  const active = Array.from({ length: activeTurns }, () => ({ awaitingHumanAnswer: false }));
  return arbitrateSlots([{ id: 'next', origin: 'human', queuedAt: 0 }], { slots, active }).length === 1;
}
