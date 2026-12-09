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
  error?: string;
  sent?: boolean;
};

export type SendOutcome = 'accepted' | 'unacknowledged' | 'expired';

/**
 * Settles one send attempt. A state whose pending id differs from the attempt is returned unchanged.
 * - accepted: the input or the retried record is cleared; nothing is sent again.
 * - unacknowledged: the text becomes the unresolved send with the same id; the input is cleared.
 * - expired: the session ended. Nothing is kept as unresolved; typed text stays in the input.
 */
export function settleSend(
  state: BrowserMessageState,
  draft: { text: string; id: string },
  outcome: SendOutcome,
  error = '',
  now = Date.now(),
): BrowserMessageState {
  if (state.pendingId !== draft.id) return state;
  const fromInput = state.draft?.id === draft.id;
  const retried = state.failed?.id === draft.id;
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
    failed: retried ? state.failed : { text: draft.text, id: draft.id, savedAt: now },
    draft: fromInput ? undefined : state.draft,
    pendingId: undefined,
    error,
  };
}
