import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { MessengerStore, MESSENGER_TTL } from '../server/messenger-store';

// Spec file 03 row 69 (AUD-03-069), slice A: the echo guard (24 h), inbox (30 min) and posts cache (7 d) TTLs
// are enforced on read; this slice adds the sweep that physically removes expired rows.
it('the messenger TTLs match spec 03 row 69', () => {
  expect(MESSENGER_TTL.echoMs).toBe(24 * 60 * 60 * 1000);
  expect(MESSENGER_TTL.inboxMs).toBe(30 * 60 * 1000);
  expect(MESSENGER_TTL.postsMs).toBe(7 * 24 * 60 * 60 * 1000);
});

it('sweepExpired removes only expired echo, inbox and post rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'msg-sweep-'));
  try {
    const file = join(dir, 'messenger.db');
    const key = randomBytes(32);
    const store = new MessengerStore(file, key);
    const now = 1_000_000_000_000;
    store.rememberEcho('echo-old', now - MESSENGER_TTL.echoMs - 1);
    store.rememberEcho('echo-new', now);
    store.receiveInbound('inbox-old', now - MESSENGER_TTL.inboxMs - 1);
    store.receiveInbound('inbox-new', now);
    store.cachePost('post-old', Buffer.from('p'), now - MESSENGER_TTL.postsMs - 1);
    store.cachePost('post-new', Buffer.from('p'), now);
    store.putCredentials(Buffer.from('creds'));

    const removed = store.sweepExpired(now);
    expect(removed).toEqual({ echo: 1, inbox: 1, posts: 1 });
    store.close();

    const raw = new DatabaseSync(file, { readOnly: true });
    const count = (table: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    expect(count('echo_guard')).toBe(1);
    expect(count('inbox')).toBe(1);
    expect(count('posts_cache')).toBe(1);
    expect(count('credentials')).toBe(1);
    raw.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('sweepExpired keeps a handled inbox row until its TTL ends', () => {
  const dir = mkdtempSync(join(tmpdir(), 'msg-sweep-'));
  try {
    const store = new MessengerStore(join(dir, 'messenger.db'), randomBytes(32));
    const now = 1_000_000_000_000;
    store.receiveInbound('inbox-live', now);
    store.markHandled('inbox-live');
    expect(store.sweepExpired(now)).toEqual({ echo: 0, inbox: 0, posts: 0 });
    expect(store.isHandled('inbox-live', now)).toBe(true);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
