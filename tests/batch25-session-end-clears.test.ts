import { it, expect, beforeEach, vi } from 'vitest';
import {
  FAILED_BROWSER_MESSAGES_KEY,
  saveFailedBrowserMessage,
} from '../src/browserFailedMessages';
import { logoutEverywhere, revokeCurrentSession } from '../src/session-end';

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
  globalThis.fetch = vi.fn(
    async () =>
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  ) as any;
});

// Review 4: every sign-out path clears the plaintext failed-send records, not only logout.
it('sign out everywhere clears the stored failed sends of the session it ends', async () => {
  expect(
    saveFailedBrowserMessage('tab-a', { text: 'secret draft', id: 'm1', savedAt: Date.now() }),
  ).toBe(true);
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).not.toBeNull();
  await logoutEverywhere();
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).toBeNull();
});

it('revoking the current session clears the stored failed sends of that session', async () => {
  expect(
    saveFailedBrowserMessage('tab-b', { text: 'secret draft', id: 'm2', savedAt: Date.now() }),
  ).toBe(true);
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).not.toBeNull();
  await revokeCurrentSession('session-1');
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).toBeNull();
});
