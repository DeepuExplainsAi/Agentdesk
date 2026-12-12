import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { downloadAttachment } from '../server/attachments';
import type { Identity } from '../server/auth';

// One record per file read: a downloaded attachment is recorded as allowed, a refused one as denied.
const actor = { id: 'user-1', role: 'member', agentIds: [] } as unknown as Identity;
const message = {
  id: 'msg-1',
  attachments: [{ name: 'notes.txt', content: 'data:text/plain;base64,aGVsbG8=' }],
};
let core: Core, dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'audit-file-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const rows = () =>
  core.store.db
    .prepare("SELECT action, target, decision, surface FROM audit_log WHERE action='file.read'")
    .all();

it('records an allowed file.read when an attachment is downloaded', () => {
  const body = downloadAttachment({
    db: core.store.db,
    actor,
    find: (id) => (id === 'msg-1' ? message : undefined),
    messageId: 'msg-1',
    index: 0,
  });
  expect(body.name).toBe('notes.txt');
  expect(body.bytes.toString()).toBe('hello');
  expect(rows()).toEqual([
    { action: 'file.read', target: 'msg-1#0', decision: 'allowed', surface: 'files' },
  ]);
});

it('records a denied file.read when the attachment is unavailable', () => {
  expect(() =>
    downloadAttachment({
      db: core.store.db,
      actor,
      find: () => undefined,
      messageId: 'missing',
      index: 0,
    }),
  ).toThrow('File unavailable');
  expect(rows()).toEqual([
    { action: 'file.read', target: 'missing#0', decision: 'denied', surface: 'files' },
  ]);
});
