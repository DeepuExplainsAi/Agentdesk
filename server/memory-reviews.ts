import { createHash } from 'node:crypto';
import { uid, type Core } from './core';
import type { Memory } from '../shared/types';
type ReviewClock = {
  id: string;
  signature: string;
  baseline: number;
  seen: number;
  lastTurn: number;
};
/** Local extractive proposals only: no hidden paid calls and no automatic memory writes. */
export class MemoryReviews {
  constructor(readonly core: Core) {}
  tick(now = Date.now()) {
    const core = this.core;
    if (core.store.get<any>('settings', 'preferences')?.memoryReviewEnabled !== true) return;
    const snapshot = core.snapshot(),
      preferences = snapshot.settings;
    for (const agent of snapshot.agents) {
      const enabled = preferences.memoryReviewEnabled === true;
      if (!enabled) continue;
      const completed = snapshot.deliveries.filter(
        (d) => d.agentId === agent.id && d.status === 'complete',
      );
      const signature = createHash('sha256')
        .update(
          JSON.stringify([
            preferences.memoryPolicyRevision,
            preferences.memoryReviewTurns,
            preferences.memoryReviewIdleMinutes,
            preferences.memoryReviewEnabled,
            agent.reviewAfterTurns,
            core.store.all<Memory>('memories').filter((m) => m.agentId === agent.id),
          ]),
        )
        .digest('hex');
      const old = core.store.get<ReviewClock>('memoryReviewClocks', agent.id);
      if (!old || old.signature !== signature || completed.length < old.seen) {
        core.store.put('memoryReviewClocks', {
          id: agent.id,
          signature,
          baseline: completed.length,
          seen: completed.length,
          lastTurn: now,
        });
        continue;
      }
      const state = { ...old };
      if (completed.length !== state.seen) {
        state.seen = completed.length;
        state.lastTurn = now;
      }
      const turns = state.seen - state.baseline;
      const due =
        turns >= Number(preferences.memoryReviewTurns || 10) ||
        (turns > 0 &&
          now - state.lastTurn >= Number(preferences.memoryReviewIdleMinutes || 30) * 60000);
      if (
        due &&
        !core.store
          .all<any>('reviews')
          .some((r) => r.agentId === agent.id && r.status === 'pending')
      ) {
        const ids = new Set(completed.map((d) => d.id));
        const messages = snapshot.messages
          .filter(
            (m) =>
              m.agentId === agent.id &&
              m.role === 'assistant' &&
              m.status === 'complete' &&
              !m.deletedAt &&
              m.deliveryId &&
              ids.has(m.deliveryId),
          )
          .slice(-3);
        if (messages.length) {
          core.store.put('reviews', {
            id: uid('review'),
            agentId: agent.id,
            status: 'pending',
            source: 'background-extractive',
            text:
              'Quoted recent assistant output for owner review; verify facts before approving:\n' +
              messages.map((m) => m.text.slice(0, 800)).join('\n\n'),
            createdAt: now,
          });
          state.baseline = state.seen;
          core.changed();
        }
      }
      core.store.put('memoryReviewClocks', state);
    }
  }
}
