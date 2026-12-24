import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';

// Spec file 03, row 52 (Deleted Thread Messages): a tombstone per deleted message, keyed by thread and message, so
// disconnected clients can reconcile the deletion. message.delete writes it; the first deletion time is kept.
function setup() {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-tombstone-'))));
  core.store.put('threads', {
    id: 'thread-1',
    agentId: 'agent-1',
    title: 'Thread one',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
  });
  return core;
}

function seedMessage(core: Core, id: string, conversationId: string) {
  core.message({
    id,
    conversationId,
    role: 'user',
    text: 'hello',
    attachments: [],
    createdAt: 1700000000000,
    status: 'complete',
  } as any);
}

it('writes a tombstone with the thread, the message and an ISO deletion time', async () => {
  const core = setup();
  seedMessage(core, 'msg-1', 'thread-1');
  await core.execute('message.delete', { id: 'msg-1' });
  const row = core.store.db
    .prepare(
      'SELECT thread_id, message_id, deleted_at FROM thread_message_tombstones WHERE message_id=?',
    )
    .get('msg-1') as { thread_id: string; message_id: string; deleted_at: string };
  expect(row.thread_id).toBe('thread-1');
  expect(row.message_id).toBe('msg-1');
  expect(Number.isNaN(Date.parse(row.deleted_at))).toBe(false);
  core.store.db.close();
});

it('keeps the first deletion time when the same message is deleted again', async () => {
  const core = setup();
  seedMessage(core, 'msg-2', 'thread-1');
  await core.execute('message.delete', { id: 'msg-2' });
  const first = core.store.db
    .prepare('SELECT deleted_at FROM thread_message_tombstones WHERE message_id=?')
    .get('msg-2') as { deleted_at: string };
  await new Promise((resolve) => setTimeout(resolve, 5));
  await core.execute('message.delete', { id: 'msg-2' });
  const rows = core.store.db
    .prepare('SELECT deleted_at FROM thread_message_tombstones WHERE message_id=?')
    .all('msg-2') as { deleted_at: string }[];
  expect(rows.length).toBe(1);
  expect(rows[0].deleted_at).toBe(first.deleted_at);
  core.store.db.close();
});

it('still deletes a message whose thread has no projection row, and writes no tombstone for it', async () => {
  const core = setup();
  seedMessage(core, 'msg-3', 'thread-without-projection');
  await expect(core.execute('message.delete', { id: 'msg-3' })).resolves.toEqual({ ok: true });
  const count = core.store.db
    .prepare('SELECT COUNT(*) AS n FROM thread_message_tombstones WHERE message_id=?')
    .get('msg-3') as { n: number };
  expect(count.n).toBe(0);
  core.store.db.close();
});
