import { it, expect } from 'vitest';
import { draftKey, clearQuestionDrafts } from '../src/question-drafts';

// A fake of the sessionStorage methods used here, so the test needs no DOM.
function fakeStorage(entries: Record<string, string>) {
  const map = new Map(Object.entries(entries));
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    keys: () => Array.from(map.keys()),
  };
}

it('a draft key belongs to one signed-in user', () => {
  expect(draftKey('user-a', 'q1')).not.toBe(draftKey('user-b', 'q1'));
});

it('logout clears every user draft and keeps unrelated keys', () => {
  const store = fakeStorage({
    [draftKey('user-a', 'q1')]: 'half-typed',
    [draftKey('user-b', 'q2')]: 'other user',
    'agentdesk.unrelated': 'keep me',
  });
  clearQuestionDrafts(store);
  expect(store.keys()).toEqual(['agentdesk.unrelated']);
});
