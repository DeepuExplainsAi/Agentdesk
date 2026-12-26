import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Mailbox, MAX_ATTACHMENTS, DRAFT_TTL_MS, EDIT_LOCK_MS } from '../server/mailbox';

// Spec file 01, section 7.1: every instruction persists atomically under an idempotency key as a Mailbox Message
// with one queued Delivery per recipient; at most 10 attachments; uploaded drafts purge after 24 h; a queued item
// being edited is locked for 10 minutes. Stored in the workspace database (Store), so it survives a restart.
function withStore(fn: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'ad-mailbox-'));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

it('uses the spec values', () => {
  expect(MAX_ATTACHMENTS).toBe(10);
  expect(DRAFT_TTL_MS).toBe(24 * 60 * 60 * 1000);
  expect(EDIT_LOCK_MS).toBe(10 * 60 * 1000);
});

it('persists a message with one queued delivery per recipient, and it survives a restart', () => {
  withStore((dir) => {
    const store = new Store(dir);
    const box = new Mailbox(store);
    const msg = box.post({ key: 'k1', body: 'hello', recipients: ['agent-a', 'agent-b'], attachments: [], now: 1000 });
    expect(box.deliveriesFor('agent-a')).toHaveLength(1);
    expect(box.deliveriesFor('agent-a')[0]).toMatchObject({ messageId: msg.id, status: 'queued' });
    store.close();

    const reopened = new Store(dir);
    const again = new Mailbox(reopened);
    expect(again.deliveriesFor('agent-b').map((d) => d.status)).toEqual(['queued']);
    reopened.close();
  });
});

it('an idempotency key posts once', () => {
  withStore((dir) => {
    const store = new Store(dir);
    const box = new Mailbox(store);
    const first = box.post({ key: 'same', body: 'x', recipients: ['agent-a'], attachments: [], now: 1 });
    const second = box.post({ key: 'same', body: 'x', recipients: ['agent-a'], attachments: [], now: 2 });
    expect(second.id).toBe(first.id);
    expect(box.deliveriesFor('agent-a')).toHaveLength(1);
    store.close();
  });
});

it('refuses more than 10 attachments', () => {
  withStore((dir) => {
    const store = new Store(dir);
    const box = new Mailbox(store);
    const eleven = Array.from({ length: 11 }, (_, i) => `f${i}`);
    expect(() => box.post({ key: 'a', body: '', recipients: ['agent-a'], attachments: eleven, now: 1 })).toThrow(/attachments/i);
    store.close();
  });
});

it('claims the oldest queued delivery for an agent, once', () => {
  withStore((dir) => {
    const store = new Store(dir);
    const box = new Mailbox(store);
    box.post({ key: 'm1', body: 'first', recipients: ['agent-a'], attachments: [], now: 10 });
    box.post({ key: 'm2', body: 'second', recipients: ['agent-a'], attachments: [], now: 20 });
    const one = box.claimHead('agent-a', 'lane-main');
    expect(one?.body).toBe('first');
    expect(box.claimHead('agent-a', 'lane-main')?.body).toBe('second');
    expect(box.claimHead('agent-a', 'lane-main')).toBeNull();
    store.close();
  });
});

it('locks a queued item for editing for 10 minutes', () => {
  withStore((dir) => {
    const store = new Store(dir);
    const box = new Mailbox(store);
    box.post({ key: 'm1', body: 'x', recipients: ['agent-a'], attachments: [], now: 0 });
    const d = box.deliveriesFor('agent-a')[0];
    box.lockForEdit(d.id, 1000);
    expect(box.editLocked(d.id, 1000 + EDIT_LOCK_MS - 1)).toBe(true);
    expect(box.editLocked(d.id, 1000 + EDIT_LOCK_MS + 1)).toBe(false);
    store.close();
  });
});

it('sweeps uploaded drafts older than 24 h and keeps the rest', () => {
  withStore((dir) => {
    const store = new Store(dir);
    const box = new Mailbox(store);
    box.post({ key: 'draft-old', body: '', recipients: [], attachments: [], draft: true, now: 0 });
    box.post({ key: 'draft-new', body: '', recipients: [], attachments: [], draft: true, now: DRAFT_TTL_MS });
    box.post({ key: 'sent', body: 'y', recipients: ['agent-a'], attachments: [], now: 0 });
    const removed = box.sweepDrafts(DRAFT_TTL_MS + 1);
    expect(removed).toBe(1);
    expect(box.hasKey('draft-old')).toBe(false);
    expect(box.hasKey('draft-new')).toBe(true);
    expect(box.hasKey('sent')).toBe(true);
    store.close();
  });
});
