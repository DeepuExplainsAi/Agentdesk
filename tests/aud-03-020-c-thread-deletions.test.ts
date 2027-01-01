import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerThreadDeletions } from '../server/thread-deletions';

// Spec file 03, row 52: a disconnected client reconciles deletions by asking for the tombstones of a thread after the
// last time it synced. Results are oldest first; a cursor excludes earlier tombstones.
function setup() {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-thread-del-'))));
  core.store.put('threads', {
    id: 'thread-1',
    agentId: 'agent-1',
    title: 'Thread one',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  });
  registerThreadDeletions(core);
  return core;
}

function seed(core: Core, id: string) {
  core.message({
    id,
    conversationId: 'thread-1',
    role: 'user',
    text: 'hello',
    attachments: [],
    createdAt: 1700000000000,
    status: 'complete',
  } as any);
}

it('lists the tombstones of a thread, oldest first', async () => {
  const core = setup();
  seed(core, 'm-a');
  seed(core, 'm-b');
  await core.execute('message.delete', { id: 'm-a' });
  await new Promise((r) => setTimeout(r, 5));
  await core.execute('message.delete', { id: 'm-b' });
  const out = (await core.execute('thread.deletions', { threadId: 'thread-1' })) as {
    deletions: { messageId: string; deletedAt: string }[];
  };
  expect(out.deletions.map((d) => d.messageId)).toEqual(['m-a', 'm-b']);
  core.store.db.close();
});

it('excludes tombstones at or before the cursor', async () => {
  const core = setup();
  seed(core, 'm-c');
  await core.execute('message.delete', { id: 'm-c' });
  const first = (await core.execute('thread.deletions', { threadId: 'thread-1' })) as {
    deletions: { deletedAt: string }[];
  };
  await new Promise((r) => setTimeout(r, 5));
  seed(core, 'm-d');
  await core.execute('message.delete', { id: 'm-d' });
  const later = (await core.execute('thread.deletions', {
    threadId: 'thread-1',
    since: first.deletions[0].deletedAt,
  })) as { deletions: { messageId: string }[] };
  expect(later.deletions.map((d) => d.messageId)).toEqual(['m-d']);
  core.store.db.close();
});

it('returns an empty list for a thread with no deletions', async () => {
  const core = setup();
  expect(await core.execute('thread.deletions', { threadId: 'thread-1' })).toEqual({
    deletions: [],
  });
  core.store.db.close();
});
