import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { ATTENTION_SURFACES } from '../server/attention-queue';

// Spec file 00 row 257 (AUD-00-257): a pending question is routed to the attention surfaces; answering it removes it.
it('a pending question is in the attention queue on all five surfaces, and an answer removes it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-attention-'));
  const core = new Core(new Store(dir));
  try {
    const a = await core.execute('agent.create', { name: 'Attention' });
    const q = core.askQuestion({ agentId: a.id, text: 'Which?', options: [{ label: 'A', hint: 'first' }, { label: 'B', hint: 'second' }, { label: 'C', hint: 'third' }] }, 'attn-1');
    // agent.create also leaves its own pending question, so the queue is checked by id.
    const entry = core.attentionQueue().find((e) => e.id === q.id);
    expect(entry).toEqual({ id: q.id, kind: 'question', surfaces: ATTENTION_SURFACES });
    await core.execute('question.answer', { id: q.id, text: 'a' });
    expect(core.attentionQueue().some((e) => e.id === q.id)).toBe(false);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
