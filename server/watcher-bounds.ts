// AUD-04-082-A: watcher backoff and data bounds. Pure.
export const RAW_FETCH_CAP_BYTES = 5_242_880;
export const TEMPLATE_PICTURE_MAX_AGE_MS = 24 * 3_600_000;

/** Active: every 30000 ms. Idle: 30000 ms, doubling per idle round, capped at 300000 ms. */
export function periodicSyncIntervalMs(state: { active: boolean; idleRounds: number }): number {
  if (state.active) return 30_000;
  return Math.min(300_000, 30_000 * 2 ** Math.min(state.idleRounds, 30));
}

export function rawFetchWithinCap(bytes: number): boolean {
  return bytes <= RAW_FETCH_CAP_BYTES;
}

export function shouldPurgeTemplatePicture(picture: { inUse: boolean; uploadedAt: number }, now: number): boolean {
  return !picture.inUse && now - picture.uploadedAt > TEMPLATE_PICTURE_MAX_AGE_MS;
}
