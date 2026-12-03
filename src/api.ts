import { createSignal } from 'solid-js';
import type { Snapshot } from '../shared/types';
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
export async function command<T = any>(name: string, input: unknown = {}): Promise<T> {
  const response = await fetch('/api/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command: name, input, requestId: crypto.randomUUID() }),
  });
  const body = await response.json();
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
    await fetch('/api/session');
    await refresh();
    const events = new EventSource('/api/events');
    events.addEventListener('ready', () => setConnection('connected'));
    events.addEventListener('change', refresh);
    events.onopen = () => setConnection('connected');
    events.onerror = () => setConnection('offline');
    return () => events.close();
  } catch {
    setConnection('offline');
  }
}
