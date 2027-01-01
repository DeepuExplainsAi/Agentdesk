// AUD-04-098-A: the persisted lower-quality preference marker written when a video stall triggers.
// The caller persists the marker and supplies the clock.

export const QUALITY_FALLBACK_MS = 86_400_000;

export interface QualityFallbackMarker {
  stalledAt: number;
  expiresAt: number;
}

export function markStall(now: number): QualityFallbackMarker {
  return { stalledAt: now, expiresAt: now + QUALITY_FALLBACK_MS };
}

export function isFallbackActive(marker: QualityFallbackMarker | undefined, now: number): boolean {
  return marker !== undefined && now < marker.expiresAt;
}
