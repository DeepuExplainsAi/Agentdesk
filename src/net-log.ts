import { createSignal } from 'solid-js';

// Requests this app sends from this browser, kept for one minute. The polling switch decides whether
// timed requests are sent at all. Off means the timed path sends nothing.
export type NetKind = 'command' | 'request' | 'stream' | 'timer';
export type NetEntry = { id: number; at: number; kind: NetKind; name: string; status: string };

export const NET_WINDOW_MS = 60_000;
const POLLING_KEY = 'agentdesk:polling';
let seq = 0;
const [entries, setEntries] = createSignal<NetEntry[]>([]);

export function logRequest(kind: NetKind, name: string, status: string, now = Date.now()) {
  setEntries((list) =>
    [
      ...list.filter((e) => now - e.at < NET_WINDOW_MS),
      { id: ++seq, at: now, kind, name, status },
    ].slice(-200),
  );
}

/** Requests sent in the last minute. Callers pass `now` so the view can drop old rows on a timer. */
export function recentRequests(now = Date.now()): NetEntry[] {
  return entries().filter((e) => now - e.at < NET_WINDOW_MS);
}

const [polling, setPollingSignal] = createSignal(
  typeof localStorage === 'undefined' || localStorage.getItem(POLLING_KEY) !== 'off',
);
export const pollingEnabled = polling;
export function setPolling(on: boolean) {
  if (typeof localStorage !== 'undefined') localStorage.setItem(POLLING_KEY, on ? 'on' : 'off');
  setPollingSignal(on);
}
