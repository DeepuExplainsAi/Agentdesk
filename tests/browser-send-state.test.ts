import { it, expect, beforeEach, vi } from 'vitest';
import { endSessionState, settleSend, type BrowserMessageState } from '../src/browserSendState';
import {
  FAILED_BROWSER_MESSAGES_KEY,
  clearFailedBrowserMessages,
  currentSessionEpoch,
  endSessionAfter,
  saveFailedBrowserMessage,
  type FailedBrowserMessage,
} from '../src/browserFailedMessages';

class MemoryStorage {
  private rows = new Map<string, string>();
  getItem(key: string) {
    return this.rows.has(key) ? this.rows.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.rows.set(key, value);
  }
  removeItem(key: string) {
    this.rows.delete(key);
  }
}
beforeEach(() => {
  (globalThis as any).localStorage = new MemoryStorage();
});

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

it('a send that fails after its session ended stores nothing and says the session ended', () => {
  const started = currentSessionEpoch();
  clearFailedBrowserMessages(); // sign-out or a 401 ends the session while the send is in flight
  const ended = currentSessionEpoch() !== started;
  const next = settleSend(base, draft, 'unacknowledged', 'Network lost', 1000, ended);
  expect(next.failed).toBeUndefined();
  expect(next.sessionEnded).toBe(true);
  expect(next.pendingId).toBeUndefined();
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).toBeNull();
});

it('a send that fails in one tab after another tab ended the session stores nothing', async () => {
  // Tab A: the send starts here and captures the session generation.
  const captured = currentSessionEpoch();
  // Tab B: a separate module instance (its own memory) ends the session.
  vi.resetModules();
  const tabB = await import('../src/browserFailedMessages');
  tabB.clearFailedBrowserMessages(); // sign-out or a 401 in the other window
  // Tab A: the send fails and compares its captured generation with the shared one.
  const ended = currentSessionEpoch() !== captured;
  const next = settleSend(base, draft, 'unacknowledged', 'Network lost', 1000, ended);
  expect(next.failed).toBeUndefined();
  expect(next.sessionEnded).toBe(true);
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).toBeNull();
});

it('a late 401 from an ended session leaves a newer session record in place', () => {
  const sessionA = currentSessionEpoch(); // session A's request is in flight
  clearFailedBrowserMessages(); // session A ends
  const sessionB = currentSessionEpoch();
  // Session B, in another tab, saves a failed send under its own generation.
  const now = Date.now();
  saveFailedBrowserMessage(
    'session-b',
    { text: 'Kept', id: 'b-1', savedAt: now, generation: sessionB } as FailedBrowserMessage,
    now,
  );
  clearFailedBrowserMessages(sessionA); // A's delayed 401 arrives
  const stored = JSON.parse(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY) || '{}');
  expect(stored['session-b']).toMatchObject({ text: 'Kept', id: 'b-1' });
  expect(currentSessionEpoch()).toBe(sessionB);
});

it('logout in flight: a record saved by a newer session survives the logout clear', async () => {
  const now = Date.now();
  saveFailedBrowserMessage(
    'session-a',
    {
      text: 'Old',
      id: 'a-1',
      savedAt: now,
      generation: currentSessionEpoch(),
    } as FailedBrowserMessage,
    now,
  );
  let finish!: () => void;
  const logout = endSessionAfter(() => new Promise<void>((resolve) => (finish = resolve)));
  // Another tab ends this session and starts a new one, which saves a send.
  clearFailedBrowserMessages(currentSessionEpoch());
  saveFailedBrowserMessage(
    'session-b',
    {
      text: 'Kept',
      id: 'b-1',
      savedAt: now,
      generation: currentSessionEpoch(),
    } as FailedBrowserMessage,
    now,
  );
  finish();
  await logout;
  const stored = JSON.parse(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY) || '{}');
  expect(stored['session-a']).toBeUndefined();
  expect(stored['session-b']).toMatchObject({ text: 'Kept', id: 'b-1' });
});

it('a save made with the old generation after cleanup leaves the store clean', () => {
  const now = Date.now();
  const generation = currentSessionEpoch();
  clearFailedBrowserMessages(generation); // cleanup runs and moves the generation on
  saveFailedBrowserMessage(
    'session-a',
    { text: 'Late', id: 'a-2', savedAt: now, generation } as FailedBrowserMessage,
    now,
  );
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).toBeNull();
});

it('a late clear for an old session leaves a newer session pending cleanup and its notice', () => {
  const pending: Record<string, BrowserMessageState> = {
    agent: { storageNotice: 'clear', clearPending: true, clearGeneration: 1 },
  };
  const after = endSessionState(pending, 0);
  expect(after.agent).toMatchObject({
    clearPending: true,
    storageNotice: 'clear',
    clearGeneration: 1,
  });
  const own = endSessionState(pending, 1);
  expect(own.agent).toMatchObject({ clearPending: false, storageNotice: undefined });
});
