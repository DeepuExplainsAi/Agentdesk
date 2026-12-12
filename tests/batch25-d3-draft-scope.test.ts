import { it, expect } from 'vitest';
import { clearDraftsForExpiredSession, draftKey } from '../src/question-drafts';

// Batch 25 D3: a late 401 from an older session must not clear the drafts of a newer session in the same tab.
function fakeStorage(initial: Record<string, string>) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
  };
}

it('a 401 for the current session clears the drafts', () => {
  const s = fakeStorage({ [draftKey('u1', 'q1')]: 'half typed' });
  expect(clearDraftsForExpiredSession(s, 4, 4)).toBe(true);
  expect(s.data.size).toBe(0);
});

it('a late 401 from an older session leaves a newer session draft in place', () => {
  const s = fakeStorage({ [draftKey('u2', 'q9')]: 'newer session text' });
  expect(clearDraftsForExpiredSession(s, 3, 4)).toBe(false);
  expect(s.data.get(draftKey('u2', 'q9'))).toBe('newer session text');
});
