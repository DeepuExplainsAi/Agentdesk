import { holdUntil } from './provider-holds';
// Spec file 01, section 7.2 (AUD-01-081): a lane may drain only when none of the 16 ordered holds applies.
import { firstPreflightHold } from './turn-scheduler';

export function laneMayDrain(active: ReadonlySet<string>): boolean {
  return firstPreflightHold(active) === null;
}

/** AUD-03-112: a multi-task agent's channel ceiling: the larger of 1 and the task limit minus active task turns. */
export function channelCeiling(taskLimit: number, activeTaskTurns: number): number {
  return Math.max(1, taskLimit - activeTaskTurns);
}

/** The holds that apply to a queued lane now. Each name is one of the 16 ordered holds in turn-scheduler.ts. */
export function preflightHolds(state: {
  conversationActive: boolean;
  providerHeld: boolean;
  previewPending: boolean;
  compacting: boolean;
  usageLimited?: boolean;
  taskLimitReached?: boolean;
  channelPaused?: boolean;
  signedOut?: boolean;
  channelSaturated?: boolean;
  stoppedTurn?: boolean;
  providerAwaitingStart?: boolean;
}): Set<string> {
  const holds = new Set<string>();
  if (state.conversationActive) holds.add('active-turn');
  if (state.providerHeld) holds.add('provider-start');
  if (state.previewPending) holds.add('pending-runtime');
  if (state.compacting) holds.add('compaction');
  if (state.usageLimited) holds.add('usage-limit');
  if (state.taskLimitReached) holds.add('task-limit');
  if (state.channelPaused) holds.add('channel');
  if (state.signedOut) holds.add('sign-in');
  if (state.channelSaturated) holds.add('channel-turn');
  if (state.stoppedTurn) holds.add('stopped-turn');
  if (state.providerAwaitingStart) holds.add('provider-turn');
  return holds;
}

/** Usage limit (AUD-03-112): no remaining quota until the reset time. Timed, so resetAt says when to re-check. */
export function usageLimitHold(
  limits: { remaining: number; total?: number; reportedAt?: number; resetAt?: number } | undefined,
  now: number,
): { held: boolean; resetAt?: number } {
  if (!limits || limits.remaining > 0) return { held: false };
  // AUD-01-084 hold times: a known reset holds to resetAt + grace; an unknown reset polls 15 minutes after the report.
  const until = holdUntil(
    limits.resetAt === undefined ? { kind: 'unknown' } : { kind: 'known-reset', resetAt: limits.resetAt },
    limits.reportedAt ?? now,
  );
  return until > now ? { held: true, resetAt: until } : { held: false };
}
