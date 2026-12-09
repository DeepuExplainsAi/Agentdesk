// Unresolved browser-pane sends, kept so a reload can recover them with their original id.
// The record is stored unencrypted in this browser's local storage: the limitation is shown on the pane.
export const FAILED_BROWSER_MESSAGES_KEY = 'agentdesk:browser-failed-messages:v1';
export const FAILED_MESSAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const FAILED_MESSAGES_CLEARED_EVENT = 'agentdesk:failed-messages-cleared';

export type FailedBrowserMessage = { text: string; id: string; savedAt: number };

function readStored(now: number): Record<string, FailedBrowserMessage> {
  try {
    const saved = JSON.parse(localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY) || '{}') || {};
    const rows: Record<string, FailedBrowserMessage> = {};
    for (const [key, value] of Object.entries(saved)) {
      const row = value as Partial<FailedBrowserMessage>;
      if (
        typeof row?.text === 'string' &&
        row.text.trim() &&
        typeof row.id === 'string' &&
        row.id &&
        typeof row.savedAt === 'number' &&
        now - row.savedAt < FAILED_MESSAGE_MAX_AGE_MS
      )
        rows[key] = { text: row.text, id: row.id, savedAt: row.savedAt };
    }
    return rows;
  } catch {
    return {};
  }
}

/**
 * Unexpired stored records, keyed by identity. Expired and malformed rows are dropped from storage
 * as well as from the returned map, so they do not wait for the next save to disappear.
 */
export function loadFailedBrowserMessages(now = Date.now()) {
  const rows = readStored(now);
  try {
    const raw = localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY);
    const next = Object.keys(rows).length ? JSON.stringify(rows) : null;
    if (raw !== null && raw !== next) {
      if (next) localStorage.setItem(FAILED_BROWSER_MESSAGES_KEY, next);
      else localStorage.removeItem(FAILED_BROWSER_MESSAGES_KEY);
    }
  } catch {
    /* Storage can be unavailable; the unexpired rows are still returned. */
  }
  return rows;
}

/**
 * Writes one record. Other stored records are kept as they are; the write is per record, so a
 * pane never replaces what another pane saved. Returns false when storage refused the write.
 */
export function saveFailedBrowserMessage(
  key: string,
  record: FailedBrowserMessage | undefined,
  now = Date.now(),
): boolean {
  try {
    const rows = readStored(now);
    if (record) rows[key] = record;
    else delete rows[key];
    if (Object.keys(rows).length)
      localStorage.setItem(FAILED_BROWSER_MESSAGES_KEY, JSON.stringify(rows));
    else localStorage.removeItem(FAILED_BROWSER_MESSAGES_KEY);
    return true;
  } catch {
    return false;
  }
}

let sessionEpoch = 0;
/** Counts session boundaries. A send started under an older epoch belongs to an ended session. */
export function currentSessionEpoch() {
  return sessionEpoch;
}

/** Removes every stored failed send, then tells open panes to drop theirs too. */
export function clearFailedBrowserMessages() {
  sessionEpoch++;
  try {
    localStorage.removeItem(FAILED_BROWSER_MESSAGES_KEY);
  } catch {
    /* Storage can be unavailable; nothing was stored to remove. */
  }
  globalThis.dispatchEvent?.(new Event(FAILED_MESSAGES_CLEARED_EVENT));
}
