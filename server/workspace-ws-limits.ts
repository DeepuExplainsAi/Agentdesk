// Spec file 01, section 6.1 row 1: team workspace WebSocket limits. Pure.
export const WS_FRAME_THRESHOLD_BYTES = 262144;
export const SNAPSHOT_THROTTLE_MS = 1000;
export const TYPING_EXPIRY_MS = 5000;
export const SESSION_ACTIVITY_LIMIT = 200;
export const SESSION_ACTIVITY_WINDOW_MS = 3600000;

/** A frame above the threshold is split into pieces; a frame at or below it is sent whole. */
export function frameNeedsSplit(bytes: number): boolean {
  return bytes > WS_FRAME_THRESHOLD_BYTES;
}

export function snapshotDue(lastSentAt: number, now: number): boolean {
  return now - lastSentAt >= SNAPSHOT_THROTTLE_MS;
}

export function typingExpired(setAt: number, now: number): boolean {
  return now - setAt > TYPING_EXPIRY_MS;
}

/** Sliding one-hour window of counted activities per session. */
export class SessionActivity {
  private readonly events = new Map<string, number[]>();

  record(sessionId: string, now: number): boolean {
    const recent = (this.events.get(sessionId) ?? []).filter((t) => now - t < SESSION_ACTIVITY_WINDOW_MS);
    if (recent.length >= SESSION_ACTIVITY_LIMIT) {
      this.events.set(sessionId, recent);
      return false;
    }
    recent.push(now);
    this.events.set(sessionId, recent);
    return true;
  }
}
