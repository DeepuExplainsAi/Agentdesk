import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { prepareTurnHistory, finalizeTurnHistory } from '../server/compaction';
import type { Message, Delivery } from '../shared/types';

it.each([1, 2])(
  'rebuilds or rejects when history changes %i time(s) during compaction',
  async (changes) => {
    const dir = mkdtempSync(join(tmpdir(), 'agentdesk-history-revision-'));
    const core = new Core(new Store(dir));
    try {
      const a = await core.execute('agent.create', { name: 'History' });
      const d = {
        id: 'turn',
        agentId: a.id,
        conversationId: a.id,
        text: 'Latest',
        clientMessageId: 'turn',
        status: 'running',
        queueOrder: 0,
        createdAt: 5,
        lane: 'main',
      } as Delivery;
      core.delivery(d);
      for (let i = 0; i < 4; i++)
        core.message({
          id: 'm' + i,
          conversationId: a.id,
          agentId: a.id,
          role: 'assistant',
          text: `private-${i}:` + 'x'.repeat(1600),
          status: 'complete',
          createdAt: i,
          pinned: false,
        } as Message);
      let remaining = changes;
      core.events.on('change', () => {
        if (remaining && core.getDelivery(d.id).contextState === 'compacting') {
          const id = 'm' + (changes - remaining);
          remaining--;
          setImmediate(() => {
            const message = core.getMessage(id);
            core.message({ ...message, deletedAt: Date.now(), text: '' });
          });
        }
      });
      const selected = () =>
        core.snapshot().messages.filter((m) => m.conversationId === a.id && !m.deletedAt);
      const task = prepareTurnHistory(core, d, selected, 1024, true);
      if (changes === 2) {
        await expect(task).rejects.toThrow('history changed');
        expect(core.store.get('compactions', 'compact-' + a.id)).toBeUndefined();
      } else {
        const result = await task;
        const committed = finalizeTurnHistory(core, d, result, 1024, true);
        expect(JSON.stringify(committed)).not.toContain('private-0');
        expect(JSON.stringify(core.store.get('compactions', 'compact-' + a.id))).not.toContain(
          'private-0',
        );
      }
    } finally {
      core.store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
