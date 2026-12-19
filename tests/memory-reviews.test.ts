import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Depth } from '../server/depth';
import { registerSettings } from '../server/settings';
import { MemoryReviews } from '../server/memory-reviews';
import type { Delivery, Message } from '../shared/types';
it('background review resets on policy/memory changes, proposes after turns or idle and never learns before approval', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-memory-review-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    depth = new Depth(core, runtime);
  registerSettings(core);
  try {
    const a = await core.execute('agent.create', { name: 'Review owner' });
    await core.execute('settings.update', {
      memoryReviewEnabled: true,
      memoryReviewTurns: 2,
      memoryReviewIdleMinutes: 1,
    });
    // Distinct edits in a single clock tick must invalidate the previous review baseline.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(500);
    try {
      await core.execute('settings.update', { memoryReviewTurns: 3 });
      const revision = Number(core.snapshot().settings.memoryPolicyRevision);
      await core.execute('settings.update', { memoryReviewTurns: 2 });
      expect(core.snapshot().settings.memoryPolicyRevision).toBeGreaterThan(revision);
    } finally {
      clock.mockRestore();
    }
    const service = new MemoryReviews(core);
    const complete = (id: string) => {
      core.delivery({
        id,
        agentId: a.id,
        conversationId: a.id,
        text: 'Fixture',
        clientMessageId: id,
        status: 'complete',
        queueOrder: 0,
        createdAt: 1,
        lane: 'main',
      } as Delivery);
      core.message({
        id: 'message-' + id,
        deliveryId: id,
        conversationId: a.id,
        agentId: a.id,
        role: 'assistant',
        text: 'Quoted fixture answer',
        status: 'complete',
        createdAt: 1,
        pinned: false,
      } as Message);
    };
    service.tick(100);
    complete('first');
    service.tick(200);
    const revisionBeforeDepth = core.snapshot().settings.memoryPolicyRevision;
    await core.execute('settings.update', {
      memoryDepth: 8,
      memoryReviewEnabled: true,
      memoryReviewTurns: 2,
      memoryReviewIdleMinutes: 1,
    });
    expect(core.snapshot().settings.memoryPolicyRevision).toBe(revisionBeforeDepth);
    expect(core.store.all('reviews')).toHaveLength(0);
    complete('second');
    service.tick(300);
    const proposal = core.store.all<any>('reviews')[0];
    expect(proposal).toMatchObject({ status: 'pending', source: 'background-extractive' });
    expect(core.snapshot().memories).toHaveLength(0);
    service.tick(70000);
    expect(core.store.all('reviews')).toHaveLength(1);
    await core.execute('review.decide', { id: proposal.id, approved: true });
    expect(core.snapshot().memories).toHaveLength(1);
    service.tick(70001);
    complete('third');
    service.tick(70002);
    expect(core.store.all('reviews')).toHaveLength(1);
    service.tick(130003);
    expect(core.store.all('reviews')).toHaveLength(2);
    await core.execute('review.decide', {
      id: core.store.all<any>('reviews')[1].id,
      approved: false,
    });
    expect(core.snapshot().memories).toHaveLength(1);
    await core.execute('agent.update', { id: a.id, reviewAfterTurns: true });
    await core.execute('settings.update', { memoryReviewEnabled: false });
    service.tick(200000);
    complete('fourth');
    service.tick(200001);
    complete('fifth');
    service.tick(200002);
    // The global experimental service is off, even if a legacy per-turn review is enabled.
    expect(core.store.all('reviews')).toHaveLength(2);
    await expect(core.execute('settings.update', { memoryDepth: 0 })).rejects.toThrow();
    await expect(core.execute('settings.update', { memoryReviewTurns: 1.5 })).rejects.toThrow();
  } finally {
    depth.close();
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
