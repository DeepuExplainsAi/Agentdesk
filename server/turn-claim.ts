// Spec file 01 (AUD-01-078): a lane turn claims the head delivery with the co-queued agent replies and plan
// continuations of its conversation. Claimed members wait for the head's run and are released when it ends.
import { isEditLocked } from './edit-lock';
import type { Core } from './core';
import type { QueuedItem } from './turn-coalesce';

type Queued = { id: string; conversationId: string; status: string; createdAt: number; queueOrder?: number; routineId?: string; parentDeliveryId?: string; delegationPath?: string[]; continuationOf?: string; summaryFor?: string; claimedBy?: string; steered?: boolean };

/** human, agent-reply, plan-continuation, or other (routine runs and summaries are never coalesced). */
export function deliveryKind(d: Queued): QueuedItem['kind'] {
  if (d.routineId || d.summaryFor) return 'other';
  if (d.continuationOf) return 'plan-continuation';
  if (d.parentDeliveryId || (d.delegationPath?.length ?? 0) > 0) return 'agent-reply';
  return 'human';
}

/** Co-queued members for the head: queued, unclaimed, same conversation, agent replies or plan continuations. Same rule as coalesceBatch. */
export function claimBatch<T extends Queued & { editLockedUntil?: number }>(head: T, queued: T[]): T[] {
  const co = queued.filter(
    (m) =>
      m.id !== head.id &&
      m.status === 'queued' &&
      !m.claimedBy &&
      !isEditLocked(m, Date.now()) &&
      m.conversationId === head.conversationId &&
      ['agent-reply', 'plan-continuation'].includes(deliveryKind(m)),
  );
  return co;
}

/** Marks the batch members as claimed by the head. Returns their ids for release. */
export function claimCoalesced(core: Core, head: Queued): string[] {
  const queued = core.snapshot().deliveries as unknown as Queued[];
  const members = claimBatch(head, queued);
  for (const m of members) {
    const current = core.getDelivery(m.id) as any;
    core.delivery({ ...current, claimedBy: head.id });
  }
  return members.map((m) => m.id);
}

/** Clears the claim on each id. A claim already gone is left alone. */
export function releaseCoalesced(core: Core, ids: string[]): void {
  for (const id of ids) {
    const current = core.getDelivery(id) as any;
    if (current?.claimedBy) {
      const { claimedBy, ...rest } = current;
      core.delivery(rest);
    }
  }
}
