// Spec file 03, row 113 (AUD-03-113): provider session states. Pure transition plus a store helper.
import type { Store } from './db';

export const SESSION_FAILED_AFTER_ERRORS = 2;
export type SessionState = 'active' | 'inactive' | 'failed';
export type SessionStatus = { state: SessionState; consecutiveErrors: number };
export type SessionEvent = 'turn-ok' | 'turn-error' | 'deactivate' | 'reactivate';

const ACTIVE: SessionStatus = { state: 'active', consecutiveErrors: 0 };

export function nextSessionStatus(prev: SessionStatus | undefined, event: SessionEvent): SessionStatus {
  const cur = prev ?? ACTIVE;
  switch (event) {
    case 'deactivate':
      return { state: 'inactive', consecutiveErrors: cur.consecutiveErrors };
    case 'reactivate':
      return ACTIVE;
    case 'turn-ok':
      return cur.state === 'active' ? ACTIVE : cur;
    case 'turn-error': {
      if (cur.state !== 'active') return cur;
      const consecutiveErrors = cur.consecutiveErrors + 1;
      return {
        state: consecutiveErrors >= SESSION_FAILED_AFTER_ERRORS ? 'failed' : 'active',
        consecutiveErrors,
      };
    }
  }
}

/** Applies an event to the runner session record, keeping its identity fields. */
export function recordSessionEvent(
  store: Store,
  ref: { id: string; agentId: string; conversationId: string },
  event: SessionEvent,
): SessionStatus {
  const existing = store.get<any>('runnerSessions', ref.id);
  const next = nextSessionStatus(
    existing ? { state: existing.state ?? 'active', consecutiveErrors: existing.consecutiveErrors ?? 0 } : undefined,
    event,
  );
  // AUD-01-083: the second consecutive failure resets provider session affinity, so no later turn resumes that session.
  const resetAffinity = next.state === 'failed' && existing?.state !== 'failed';
  const { sessionId: _dropped, ...kept } = existing ?? {};
  store.put('runnerSessions', { ...(resetAffinity ? kept : existing), ...ref, ...next });
  return next;
}
