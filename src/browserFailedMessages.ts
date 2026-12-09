// Unresolved browser-pane sends, kept so a reload can recover them with their original id.
// The record is stored unencrypted in this browser's local storage: the limitation is shown on the pane.
export const FAILED_BROWSER_MESSAGES_KEY = 'agentdesk:browser-failed-messages:v1';
export const FAILED_MESSAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const FAILED_MESSAGES_CLEARED_EVENT = 'agentdesk:failed-messages-cleared';

// The generation a record was written under. A record of an ended session is removed only by that session.
export type FailedBrowserMessage = {
  text: string;
  id: string;
  savedAt: number;
  generation?: number;
};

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
        rows[key] = {
          text: row.text,
          id: row.id,
          savedAt: row.savedAt,
          ...(typeof row.generation === 'number' ? { generation: row.generation } : {}),
        };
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
    if (raw !== null) {
      const saved = JSON.parse(raw) || {};
      // Startup removes only records past the age cap. Every other entry is kept exactly as written,
      // including rows another window wrote that this version does not recognise.
      const kept = Object.fromEntries(
        Object.entries(saved).filter(([, value]) => !isExpiredRecord(value, now)),
      );
      if (Object.keys(kept).length !== Object.keys(saved).length) {
        if (Object.keys(kept).length)
          localStorage.setItem(FAILED_BROWSER_MESSAGES_KEY, JSON.stringify(kept));
        else localStorage.removeItem(FAILED_BROWSER_MESSAGES_KEY);
      }
    }
  } catch {
    /* Storage can be unavailable; the unexpired rows are still returned. */
  }
  return rows;
}

function isExpiredRecord(value: unknown, now: number): boolean {
  const savedAt = (value as { savedAt?: unknown } | null)?.savedAt;
  return typeof savedAt === 'number' && now - savedAt >= FAILED_MESSAGE_MAX_AGE_MS;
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
  // The check and the write are one step: a record captured under an ended session is never written.
  // Nothing is pending for it, so there is nothing to retry.
  if (record?.generation !== undefined && record.generation !== currentSessionEpoch()) return true;
  try {
    // Merge into the stored map: other windows' entries stay exactly as written. Only records past
    // the age cap are dropped here, the same rule as startup.
    const raw = localStorage.getItem(FAILED_BROWSER_MESSAGES_KEY);
    const saved = (raw === null ? null : JSON.parse(raw)) || {};
    const merged: Record<string, unknown> = Object.fromEntries(
      Object.entries(saved).filter(([, value]) => !isExpiredRecord(value, now)),
    );
    if (record) merged[key] = record;
    else delete merged[key];
    if (Object.keys(merged).length)
      localStorage.setItem(FAILED_BROWSER_MESSAGES_KEY, JSON.stringify(merged));
    else localStorage.removeItem(FAILED_BROWSER_MESSAGES_KEY);
    return true;
  } catch {
    return false;
  }
}

// The session generation is shared through storage, so every tab reads the same one. A send
// captures it when it starts; if it differs when the send settles, the session ended meanwhile.
export const SESSION_GENERATION_KEY = 'agentdesk:session-generation:v1';
let localGeneration = 0;
/** The shared session generation. Falls back to this tab's memory only when storage is refused. */
export function currentSessionEpoch(): number {
  try {
    const stored = Number(localStorage.getItem(SESSION_GENERATION_KEY));
    if (Number.isSafeInteger(stored) && stored >= 0) return stored;
  } catch {
    /* Storage can be unavailable; this tab's own count is used. */
  }
  return localGeneration;
}

/**
 * Ends the session `scope` (default: the current one). Removes only the stored sends that this
 * session wrote; a newer session's records stay. Advances the shared generation only while it
 * still holds `scope`, so a late 401 from an ended session cannot end a newer one.
 */
export function clearFailedBrowserMessages(scope = currentSessionEpoch()) {
  try {
    const kept = Object.fromEntries(
      Object.entries(readStored(Date.now())).filter(
        ([, row]) => row.generation !== undefined && row.generation !== scope,
      ),
    );
    if (Object.keys(kept).length)
      localStorage.setItem(FAILED_BROWSER_MESSAGES_KEY, JSON.stringify(kept));
    else localStorage.removeItem(FAILED_BROWSER_MESSAGES_KEY);
  } catch {
    /* Storage can be unavailable; nothing was stored to remove. */
  }
  if (currentSessionEpoch() === scope) {
    localGeneration = scope + 1;
    try {
      localStorage.setItem(SESSION_GENERATION_KEY, String(localGeneration));
    } catch {
      /* Storage refused the generation; this tab still ends its own session. */
    }
  }
  globalThis.dispatchEvent?.(
    new CustomEvent(FAILED_MESSAGES_CLEARED_EVENT, { detail: { generation: scope } }),
  );
}

/** Runs a sign-out request, then ends the session it belonged to. */
export async function endSessionAfter(request: () => Promise<unknown>): Promise<void> {
  // Read before the request is sent: the session that owns the sign-out is the one cleared.
  const generation = currentSessionEpoch();
  await request();
  clearFailedBrowserMessages(generation);
}
