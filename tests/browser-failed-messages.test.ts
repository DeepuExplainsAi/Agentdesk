import { it, expect, beforeEach } from 'vitest';
import {
  FAILED_BROWSER_MESSAGES_KEY,
  FAILED_MESSAGE_MAX_AGE_MS,
  clearFailedBrowserMessages,
  loadFailedBrowserMessages,
  saveFailedBrowserMessage,
} from '../src/browserFailedMessages';

class MemoryStorage {
  private rows = new Map<string, string>();
  refuseWrites = false;
  getItem(key: string) {
    return this.rows.has(key) ? this.rows.get(key)! : null;
  }
  setItem(key: string, value: string) {
    if (this.refuseWrites) throw new Error('QuotaExceededError');
    this.rows.set(key, value);
  }
  removeItem(key: string) {
    this.rows.delete(key);
  }
}

const now = Date.UTC(2026, 11, 3);
const stored = () => JSON.parse(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY) || 'null');

beforeEach(() => {
  (globalThis as any).localStorage = new MemoryStorage();
});

it('writes one record and keeps the other stored records untouched', () => {
  localStorage.setItem(
    FAILED_BROWSER_MESSAGES_KEY,
    JSON.stringify({ other: { text: 'kept', id: 'b', savedAt: now } }),
  );
  expect(saveFailedBrowserMessage('mine', { text: 'x', id: 'a', savedAt: now }, now)).toBe(true);
  expect(Object.keys(stored()).sort()).toEqual(['mine', 'other']);
  expect(stored().other).toEqual({ text: 'kept', id: 'b', savedAt: now });
  expect(saveFailedBrowserMessage('mine', undefined, now)).toBe(true);
  expect(Object.keys(stored())).toEqual(['other']);
});

it('reports a refused write as false instead of throwing', () => {
  (localStorage as any).refuseWrites = true;
  expect(saveFailedBrowserMessage('mine', { text: 'x', id: 'a', savedAt: now }, now)).toBe(false);
});

it('drops records older than the age cap and ignores malformed rows on load', () => {
  localStorage.setItem(
    FAILED_BROWSER_MESSAGES_KEY,
    JSON.stringify({
      fresh: { text: 'fresh', id: 'a', savedAt: now },
      old: { text: 'old', id: 'b', savedAt: now - FAILED_MESSAGE_MAX_AGE_MS - 1 },
      blank: { text: '  ', id: 'c', savedAt: now },
      untimed: { text: 'no time', id: 'd' },
    }),
  );
  expect(Object.keys(loadFailedBrowserMessages(now))).toEqual(['fresh']);
});

it('clear removes every stored record', () => {
  saveFailedBrowserMessage('mine', { text: 'x', id: 'a', savedAt: now }, now);
  clearFailedBrowserMessages();
  expect(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY)).toBeNull();
});

it('load removes expired records from storage, not only from memory', () => {
  localStorage.setItem(
    FAILED_BROWSER_MESSAGES_KEY,
    JSON.stringify({
      fresh: { text: 'fresh', id: 'a', savedAt: now },
      old: { text: 'old', id: 'b', savedAt: now - FAILED_MESSAGE_MAX_AGE_MS - 1 },
    }),
  );
  loadFailedBrowserMessages(now);
  expect(Object.keys(stored())).toEqual(['fresh']);
});

it('startup cleanup removes only expired records and keeps every other row exactly as written', () => {
  const other = {
    text: 'Written by another window',
    id: 'w-1',
    savedAt: now,
    generation: 2,
    extra: 'kept',
  };
  const blank = { text: '  ', id: 'c', savedAt: now };
  const untimed = { text: 'no time', id: 'd' };
  localStorage.setItem(
    FAILED_BROWSER_MESSAGES_KEY,
    JSON.stringify({
      other,
      blank,
      untimed,
      old: { text: 'old', id: 'b', savedAt: now - FAILED_MESSAGE_MAX_AGE_MS - 1 },
    }),
  );
  loadFailedBrowserMessages(now);
  expect(stored()).toEqual({ other, blank, untimed });
});

it('a save merges into the stored map: another window malformed row and unknown fields survive', () => {
  const other = { text: '  ', id: 'x', savedAt: now, generation: 4, extra: 'kept' };
  localStorage.setItem(FAILED_BROWSER_MESSAGES_KEY, JSON.stringify({ other }));
  saveFailedBrowserMessage('mine', { text: 'Mine', id: 'm-1', savedAt: now }, now);
  expect(stored()).toEqual({ other, mine: { text: 'Mine', id: 'm-1', savedAt: now } });
});
