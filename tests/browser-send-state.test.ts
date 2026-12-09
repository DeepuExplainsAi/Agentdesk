import { it, expect } from 'vitest';
import { settleSend, type BrowserMessageState } from '../src/browserSendState';

const draft = { text: 'Hello agent', id: 'id-1' };
const base: BrowserMessageState = { draft, pendingId: 'id-1' };

it('an accepted send from the input clears the input and says sent', () => {
  const next = settleSend(base, draft, 'accepted');
  expect(next).toMatchObject({ sent: true, pendingId: undefined });
  expect(next.draft).toBeUndefined();
  expect(next.failed).toBeUndefined();
});

it('an unacknowledged send moves its text out of the input with the same id', () => {
  const next = settleSend(base, draft, 'unacknowledged', 'Fixture lost', 1000);
  expect(next.failed).toEqual({ text: 'Hello agent', id: 'id-1', savedAt: 1000 });
  expect(next.draft).toBeUndefined();
  expect(next.pendingId).toBeUndefined();
  expect(next.error).toBe('Fixture lost');
});

it('a retry that is acknowledged keeps a newer input draft and its own id', () => {
  const newer = { text: 'Newer message', id: 'id-2' };
  const failed = { text: 'Hello agent', id: 'id-1', savedAt: 1000 };
  const next = settleSend({ draft: newer, failed, pendingId: 'id-1' }, failed, 'accepted');
  expect(next.failed).toBeUndefined();
  expect(next.draft).toEqual(newer);
  expect(next.sent).toBe(true);
});

it('a retry that is unacknowledged keeps the first failure time and id', () => {
  const failed = { text: 'Hello agent', id: 'id-1', savedAt: 1000 };
  const next = settleSend({ failed, pendingId: 'id-1' }, failed, 'unacknowledged', 'again', 9000);
  expect(next.failed).toEqual(failed);
});

it('a 401 from the send clears the pending id, stores nothing, and keeps the typed text', () => {
  const next = settleSend(base, draft, 'expired', 'Session expired', 1000);
  expect(next.pendingId).toBeUndefined();
  expect(next.failed).toBeUndefined();
  expect(next.draft).toEqual(draft);
  expect(next.sent).toBeFalsy();
});

it('a state whose pending id does not match is left untouched', () => {
  expect(settleSend({ pendingId: 'other' }, draft, 'accepted')).toEqual({ pendingId: 'other' });
});
