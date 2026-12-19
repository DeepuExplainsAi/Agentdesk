import { it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { downloadAttachment } from '../server/attachments';

const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE audit_log(id TEXT PRIMARY KEY,created_at INTEGER NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,outcome TEXT NOT NULL,surface TEXT NOT NULL DEFAULT "",agent TEXT NOT NULL DEFAULT "",decision TEXT NOT NULL DEFAULT "",args TEXT NOT NULL DEFAULT "{}")');
const actor = { id: 'user-ada', role: 'member' } as any;

it('a failed download names the reason and the next step', () => {
  let message = '';
  try {
    downloadAttachment({ db, actor, find: () => undefined, messageId: 'm-1', index: 0 });
  } catch (error) {
    message = (error as Error).message;
  }
  expect(message).toMatch(/no longer available/i);
  expect(message).toMatch(/attach it again/i);
});

it('a download of a deleted message names the same reason and next step', () => {
  let message = '';
  try {
    downloadAttachment({
      db,
      actor,
      find: () => ({ deletedAt: 1, attachments: [{ name: 'a.txt', content: 'data:text/plain;base64,YQ==' }] }),
      messageId: 'm-2',
      index: 0,
    });
  } catch (error) {
    message = (error as Error).message;
  }
  expect(message).toMatch(/no longer available/i);
  expect(message).toMatch(/attach it again/i);
});
