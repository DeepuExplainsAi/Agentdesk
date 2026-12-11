import { clearDraftsForExpiredSession } from './question-drafts';
import { clearFailedBrowserMessages, currentSessionEpoch } from './browserFailedMessages';
import { createSignal } from 'solid-js';
import type { Snapshot } from '../shared/types';
import { logRequest, pollingEnabled } from './net-log';
export const [userPreferences, setUserPreferences] = createSignal<any>();
export const [identity, setIdentity] = createSignal<{
  id: string;
  email: string;
  role: string;
  agentIds: string[];
  agentAccess?: Record<string, 'none' | 'view' | 'chat' | 'manage'>;
} | null>(null);
export const [authState, setAuthState] = createSignal<{
  setupRequired: boolean;
  loading: boolean;
  csrf?: string;
}>({ setupRequired: false, loading: true });
let eventStream: EventSource | undefined;
export async function authRequest(action: string, input: unknown = {}) {
  const r = await fetch('/api/auth/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': authState().csrf || '' },
    body: JSON.stringify(input),
  });
  logRequest('request', 'auth.' + action, String(r.status));
  const body = await r.json();
  if (!r.ok) throw new Error(body.error || 'Account request failed');
  if (body.user) {
    setIdentity(body.user);
    setAuthState({ ...body, loading: false });
  }
  return body;
}
export const [snapshot, setSnapshot] = createSignal<Snapshot>();
export const [connection, setConnection] = createSignal<'connecting' | 'connected' | 'offline'>(
  'connecting',
);
export const [toast, setToast] = createSignal('');
let toastTimer: ReturnType<typeof setTimeout>;
export function notify(message: string) {
  setToast(message);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => setToast(''), 4500);
}
/** The session ended while the command was in flight: nothing it did is retried or kept. */
export class SessionExpiredError extends Error {}
export async function command<T = any>(name: string, input: unknown = {}): Promise<T> {
  return send('command', name, input);
}

/** A request the app sends on its own timer. Nothing is sent while polling is off. */
export async function pollCommand<T = any>(
  name: string,
  input: unknown = {},
): Promise<T | undefined> {
  if (!pollingEnabled()) return undefined;
  return send('timer', name, input);
}

async function send<T>(kind: 'command' | 'timer', name: string, input: unknown): Promise<T> {
  // The session this request belongs to. A late 401 can end only this session.
  const generation = currentSessionEpoch();
  const response = await fetch('/api/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': authState().csrf || '' },
    body: JSON.stringify({ command: name, input, requestId: crypto.randomUUID() }),
  });
  logRequest(kind, name, String(response.status));
  const body = await response.json();
  if (response.status === 401) {
    clearFailedBrowserMessages(generation);
    // Drafts go only when this request's session is still the current one (Batch 25 D3).
    try {
      clearDraftsForExpiredSession(sessionStorage, generation, currentSessionEpoch());
    } catch {}
    setIdentity(null);
    setSnapshot(undefined);
    eventStream?.close();
    throw new SessionExpiredError(body.error || 'Session expired');
  }
  if (!response.ok) throw new Error(body.error || 'Something went wrong');
  return body.result;
}
let refreshing: Promise<void> | undefined,
  again = false;
export function refresh(): Promise<void> {
  if (refreshing) {
    again = true;
    return refreshing;
  }
  refreshing = (async () => {
    do {
      again = false;
      try {
        setSnapshot(await command('workspace.snapshot'));
      } catch (e: any) {
        notify(e.message);
      }
    } while (again);
  })().finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

export async function act<T = any>(name: string, input: unknown = {}): Promise<T | undefined> {
  try {
    const result = await command<T>(name, input);
    await refresh();
    return result;
  } catch (e: any) {
    notify(e.message);
  }
}
export async function connect() {
  try {
    eventStream?.close();
    const sessionResponse = await fetch('/api/session');
    logRequest('request', 'session', String(sessionResponse.status));
    const session = await sessionResponse.json();
    setIdentity(session.user);
    setAuthState({ ...session, loading: false });
    if (!session.user) return;
    setUserPreferences(await command('user.preferences'));
    await refresh();
    const events = new EventSource('/api/events');
    logRequest('stream', 'events', 'open');
    eventStream = events;
    events.addEventListener('ready', () => setConnection('connected'));
    events.addEventListener('change', refresh);
    events.onopen = () => setConnection('connected');
    events.onerror = () => {
      logRequest('stream', 'events', 'error');
      setConnection('offline');
    };
    return () => events.close();
  } catch {
    setConnection('offline');
  }
}

// Native EventSource reconnects transient outages; waking a background page also refreshes
// missed changes and recreates a permanently closed stream after session revalidation.
if (typeof window !== 'undefined') {
  const resume = () => {
    if (document.visibilityState === 'hidden' || !identity()) return;
    if (eventStream?.readyState === EventSource.CLOSED) void connect();
    else void refresh();
  };
  window.addEventListener('online', resume);
  document.addEventListener('visibilitychange', resume);
}
