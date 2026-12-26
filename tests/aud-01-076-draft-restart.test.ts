import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Mailbox, DRAFT_TTL_MS } from '../server/mailbox';
import { Core } from '../server/core';

// Spec file 01 section 7.1 (AUD-01-076): an uploaded draft survives a restart and is purged after 24 h; a source
// writes its delivery (queued) before any run starts. Proof tests: they pass on first run (not red first; disclosed).
it('a draft survives a restart and is swept by the 24 h rule after it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-draft-restart-'));
  try {
    const first = new Store(dir);
    new Mailbox(first).post({ key: 'draft-keep', body: 'x', recipients: [], attachments: [], draft: true, now: 1000 });
    first.close();
    const reopened = new Store(dir);
    const box = new Mailbox(reopened);
    expect(box.hasKey('draft-keep')).toBe(true);
    expect(box.sweepDrafts(1000 + DRAFT_TTL_MS - 1)).toBe(0);
    expect(box.sweepDrafts(1000 + DRAFT_TTL_MS + 1)).toBe(1);
    expect(box.hasKey('draft-keep')).toBe(false);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('enqueue stores a queued delivery before any run starts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-enqueue-first-'));
  const core = new Core(new Store(dir));
  try {
    const agent = (await core.execute('agent.create', { name: 'Queued', provider: 'demo', model: 'demo-v1' })) as any;
    const d = core.enqueue({
      agentId: agent.id,
      routedAgentId: agent.id,
      conversationId: agent.id,
      text: 'first',
      clientMessageId: 'queued-first',
    });
    expect(core.getDelivery(d.id).status).toBe('queued');
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
