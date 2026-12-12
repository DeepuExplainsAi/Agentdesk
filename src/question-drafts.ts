import { clearFailedBrowserMessages, currentSessionEpoch } from './browserFailedMessages';
// Unsent question-card text, kept in sessionStorage for this tab. The key carries the signed-in
// user's id, so a second user in the same tab never sees the first user's text.
const PREFIX = 'agentdesk.questionDraft.';

export function draftKey(userId: string, questionId: string): string {
  return `${PREFIX}${userId}.${questionId}`;
}

// Logout (and session expiry) removes every draft, for every user, from this tab.
export function clearQuestionDrafts(storage: {
  readonly length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
}): void {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k);
  }
  for (const k of keys) storage.removeItem(k);
}

// Browser entry point: clear this tab's drafts. Storage can be unavailable; then there is nothing to clear.
export function clearQuestionDraftsInTab(): void {
  try {
    clearQuestionDrafts(sessionStorage);
  } catch {}
}

// A 401 ends only the session its request belonged to. A request sent before a newer sign-in must not clear
// the newer session's drafts in this tab (Batch 25 D3). Returns whether the drafts were cleared.
export function clearDraftsForExpiredSession(
  storage: Parameters<typeof clearQuestionDrafts>[0],
  requestEpoch: number,
  currentEpoch: number,
): boolean {
  if (requestEpoch !== currentEpoch) return false;
  clearQuestionDrafts(storage);
  return true;
}

/**
 * A 401 for a request that started in `requestGeneration`. Reads the shared epoch before the
 * failed-send cleanup advances it, so the request's own session drafts are still cleared.
 */
export function endExpiredRequestSession(
  storage: Parameters<typeof clearQuestionDrafts>[0],
  requestGeneration: number,
): void {
  const endingEpoch = currentSessionEpoch();
  clearFailedBrowserMessages(requestGeneration);
  clearDraftsForExpiredSession(storage, requestGeneration, endingEpoch);
}
