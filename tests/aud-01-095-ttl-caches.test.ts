import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { MessengerStore, MESSENGER_TTL } from '../server/messenger-store';

// Spec file 03 section 1.3 (AUD-01-095), slice B: TTL rules for the echo guard (24 h), the inbound dedup inbox
// (30 min, plus a handled flag) and the published posts cache (7 days).
const H = 60 * 60 * 1000;
const MIN = 60 * 1000;

it('the TTLs match the spec: echo 24 h, inbox 30 min, posts 7 days', () => {
  expect(MESSENGER_TTL).toEqual({ echoMs: 24 * H, inboxMs: 30 * MIN, postsMs: 7 * 24 * H });
});

it('an echo is remembered for 24 hours and then forgotten', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-echo-'));
  const store = new MessengerStore(join(dir, 'm.db'), randomBytes(32));
  try {
    store.rememberEcho('msg-1', 1000);
    expect(store.seenEcho('msg-1', 1000 + 24 * H - 1)).toBe(true);
    expect(store.seenEcho('msg-1', 1000 + 24 * H)).toBe(false);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an inbound message is new once, duplicate within 30 minutes, and new again after that', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-inbox-'));
  const store = new MessengerStore(join(dir, 'm.db'), randomBytes(32));
  try {
    expect(store.receiveInbound('in-1', 0)).toBe('new');
    expect(store.receiveInbound('in-1', 30 * MIN - 1)).toBe('duplicate');
    expect(store.receiveInbound('in-1', 30 * MIN)).toBe('new');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a handled inbound message stays a duplicate until its TTL expires', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-handled-'));
  const store = new MessengerStore(join(dir, 'm.db'), randomBytes(32));
  try {
    store.receiveInbound('in-2', 0);
    store.markHandled('in-2');
    expect(store.isHandled('in-2', 10 * MIN)).toBe(true);
    expect(store.isHandled('in-2', 30 * MIN)).toBe(false);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a published post is cached for 7 days', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-posts-'));
  const store = new MessengerStore(join(dir, 'm.db'), randomBytes(32));
  try {
    store.cachePost('post-1', Buffer.from('POST-BODY'), 0);
    expect(store.getPost('post-1', 7 * 24 * H - 1)!.toString()).toBe('POST-BODY');
    expect(store.getPost('post-1', 7 * 24 * H)).toBeUndefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
