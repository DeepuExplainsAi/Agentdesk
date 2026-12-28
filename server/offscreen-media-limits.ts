// AUD-01-010-A: limits for the offscreen video frame and audio decoder. Pure: the decoder supplies stage timings.
export const MEDIA_LIMITS = {
  readMs: 900_000,
  metadataMs: 120_000,
  downloadMs: 480_000,
  decodeMs: 120_000,
  fileBytes: 524_288_000,
  keyframeLongSide: 768,
} as const;

const STAGE_MS = {
  read: MEDIA_LIMITS.readMs,
  metadata: MEDIA_LIMITS.metadataMs,
  download: MEDIA_LIMITS.downloadMs,
  decode: MEDIA_LIMITS.decodeMs,
} as const;

export function mediaStageVerdict(stage: keyof typeof STAGE_MS, elapsedMs: number): 'ok' | 'timeout' {
  return elapsedMs >= STAGE_MS[stage] ? 'timeout' : 'ok';
}

export function mediaFileAllowed(bytes: number): boolean {
  return bytes <= MEDIA_LIMITS.fileBytes;
}

/** Scales the keyframe so its long side is at most 768 px. Frames already within the limit keep their size. */
export function keyframeSize(width: number, height: number): { width: number; height: number } {
  const long = Math.max(width, height);
  if (long <= MEDIA_LIMITS.keyframeLongSide) return { width, height };
  const scale = MEDIA_LIMITS.keyframeLongSide / long;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
