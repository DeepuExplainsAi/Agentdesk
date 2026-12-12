import { it, expect, beforeEach } from 'vitest';
import { draftKey } from '../src/question-drafts';
import { endExpiredRequestSession } from '../src/question-drafts';
import { SESSION_GENERATION_KEY } from '../src/browserFailedMessages';

// Review (api.ts 401 path): the expired session's drafts must be cleared even though the failed-send
// cleanup advances the shared epoch. A newer session's drafts stay.
class MemoryStorage {
  private rows = new Map<string, string>();
  get length() {
    return this.rows.size;
  }
  key(i: number) {
    return [...this.rows.keys()][i] ?? null;
  }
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
let session: MemoryStorage;
beforeEach(() => {
  (globalThis as any).localStorage = new MemoryStorage();
  session = new MemoryStorage();
});

it('a current-session 401 clears that session drafts even though the failed-send cleanup moves the epoch', () => {
  localStorage.setItem(SESSION_GENERATION_KEY, '4');
  session.setItem(draftKey('u1', 'q1'), 'typed answer');
  endExpiredRequestSession(session as any, 4);
  expect(session.getItem(draftKey('u1', 'q1'))).toBeNull();
});

it('a late 401 from an older session keeps the drafts of a newer session', () => {
  localStorage.setItem(SESSION_GENERATION_KEY, '5');
  session.setItem(draftKey('u1', 'q1'), 'newer typed answer');
  endExpiredRequestSession(session as any, 4);
  expect(session.getItem(draftKey('u1', 'q1'))).toBe('newer typed answer');
});
