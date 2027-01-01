// Spec file 01, section 7.2: global slot arbitration and ordered pre-flight holds. Pure.
import { isEditLocked } from './edit-lock';

export const PREFLIGHT_HOLDS = [
  'providers-not-ready',
  'drain-running',
  'active-turn',
  'provider-turn',
  'one-turn',
  'channel-turn',
  'task-limit',
  'endpoint-reload',
  'provider-start',
  'compaction',
  'usage-limit',
  'sign-in',
  'machine',
  'channel',
  'stopped-turn',
  'pending-runtime',
] as const;
export type PreflightHold = (typeof PREFLIGHT_HOLDS)[number];

export function firstPreflightHold(active: ReadonlySet<PreflightHold | string>): PreflightHold | null {
  for (const hold of PREFLIGHT_HOLDS) if (active.has(hold)) return hold;
  return null;
}

export type Origin = 'human' | 'agent' | 'routine' | 'background';
export type WaitingLane = { id: string; origin: Origin; queuedAt: number };
export type ActiveTurn = { awaitingHumanAnswer: boolean };

const RANK: Record<Origin, number> = { human: 0, agent: 1, routine: 1, background: 1 };

/** Picks lanes to start. Human lanes first, then oldest. A lane waiting only for a human answer holds no slot. */
export function arbitrateSlots(
  waiting: WaitingLane[],
  state: { slots: number | null; active: ActiveTurn[] },
): WaitingLane[] {
  const used = state.active.filter((t) => !t.awaitingHumanAnswer).length;
  const free = state.slots === null ? Number.POSITIVE_INFINITY : Math.max(0, state.slots - used);
  const ordered = [...waiting].sort((a, b) => RANK[a.origin] - RANK[b.origin] || a.queuedAt - b.queuedAt);
  return ordered.slice(0, free);
}

/** Origin of a queued delivery for slot arbitration: routine run, agent-to-agent delegation, background task, or the human. */
export function deliveryOrigin(d: {
  routineId?: string;
  parentDeliveryId?: string;
  delegationPath?: string[];
  lane?: string;
}): Origin {
  if (d.routineId) return 'routine';
  if (d.parentDeliveryId || (d.delegationPath?.length ?? 0) > 0) return 'agent';
  if (d.lane === 'task') return 'background';
  return 'human';
}

/** Queued deliveries in the order the drain should start them: human first, then oldest (createdAt, then queue order). */
export function orderForDrain<
  T extends { status: string; createdAt: number; queueOrder: number; editLockedUntil?: number },
>(deliveries: T[], now: number = Date.now()): T[] {
  // AUD-01-076: an edited queued item is not started until its edit lock expires.
  const queued = deliveries.filter((d) => d.status === 'queued' && !isEditLocked(d, now));
  return queued
    .map((d) => ({ d, rank: RANK[deliveryOrigin(d as any)] }))
    .sort((a, b) => a.rank - b.rank || a.d.createdAt - b.d.createdAt || a.d.queueOrder - b.d.queueOrder)
    .map((x) => x.d);
}
