import type { FailedBrowserMessage } from './browserFailedMessages';

// Shared by every mounted pane in this renderer, scoped to actor and conversation.
export type BrowserMessageState = {
  // The editable input only. Editing it never changes the id of an unresolved send.
  draft?: { text: string; id: string };
  pendingId?: string;
  // The unresolved send, kept apart from the input. Its id is fixed until it is retried or discarded.
  failed?: FailedBrowserMessage;
  // Storage refused the save of the unresolved send, or the clear of an accepted send's stored copy.
  storageNotice?: 'save' | 'clear';
  // An accepted send's stored copy is still present. The clear is retried; the message is never sent again.
  clearPending?: boolean;
  // The session generation whose cleanup is pending. Only an end of that session cancels it.
  clearGeneration?: number;
  error?: string;
  sent?: boolean;
  // The send was started in a session that has since ended (sign-out or 401). Nothing it did is kept.
  sessionEnded?: boolean;
};

export type SendOutcome = 'accepted' | 'unacknowledged' | 'expired';

/**
 * Settles one send attempt. A state whose pending id differs from the attempt is returned unchanged.
 * - accepted: the input or the retried record is cleared; nothing is sent again.
 * - unacknowledged: the text becomes the unresolved send with the same id; the input is cleared.
 * - expired: the session ended. Nothing is kept as unresolved; typed text stays in the input.
 * - sessionEnded: the session ended while the send was in flight, whatever the outcome. The
 *   settle is dropped: nothing is written, typed text stays in the input, and the pane says why.
 */
export function settleSend(
  state: BrowserMessageState,
  draft: { text: string; id: string },
  outcome: SendOutcome,
  error = '',
  now = Date.now(),
  sessionEnded = false,
  generation?: number,
): BrowserMessageState {
  if (state.pendingId !== draft.id) return state;
  const fromInput = state.draft?.id === draft.id;
  const retried = state.failed?.id === draft.id;
  if (sessionEnded)
    return {
      ...state,
      failed: retried ? undefined : state.failed,
      pendingId: undefined,
      sent: false,
      error: '',
      sessionEnded: true,
    };
  if (outcome === 'accepted')
    return {
      ...state,
      draft: fromInput ? undefined : state.draft,
      failed: retried ? undefined : state.failed,
      pendingId: undefined,
      sent: fromInput || retried,
      error: '',
    };
  if (outcome === 'expired')
    return {
      ...state,
      failed: retried ? undefined : state.failed,
      pendingId: undefined,
      error: '',
    };
  return {
    ...state,
    // A retry keeps the record it already has: its id and first-failure time.
    failed: retried ? state.failed : { text: draft.text, id: draft.id, savedAt: now, generation },
    draft: fromInput ? undefined : state.draft,
    pendingId: undefined,
    error,
  };
}

/**
 * A session ended (`generation` is the ended session). Cancels only what that session owned: its
 * failed records and its pending cleanup. A newer session's pending cleanup and notice stay.
 */
export function endSessionState(
  all: Record<string, BrowserMessageState>,
  generation: number | undefined,
): Record<string, BrowserMessageState> {
  const ended = Number.isSafeInteger(generation) ? generation : undefined;
  return Object.fromEntries(
    Object.entries(all).map(([key, state]) => {
      const ownsCleanup =
        !!state.clearPending && ended !== undefined && state.clearGeneration === ended;
      const ownsFailed =
        !!state.failed &&
        ended !== undefined &&
        (state.failed.generation === undefined || state.failed.generation === ended);
      if (!ownsCleanup && !ownsFailed) return [key, state];
      return [
        key,
        {
          ...state,
          failed: ownsFailed ? undefined : state.failed,
          storageNotice: undefined,
          clearPending: ownsCleanup ? false : state.clearPending,
          clearGeneration: ownsCleanup ? undefined : state.clearGeneration,
        },
      ];
    }),
  );
}
