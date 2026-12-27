import { it, expect } from 'vitest';
import { QualityFallbackMarker, QUALITY_FALLBACK_MS, markStall, isFallbackActive } from '../server/quality-fallback';

// AUD-04-098-A: a stall persists a lower-quality preference marker valid for 86400000 ms (24 hours).
it('the marker is valid for 24 hours', () => {
  expect(QUALITY_FALLBACK_MS).toBe(86_400_000);
});

it('a stall writes a marker that expires 24 hours later', () => {
  const marker: QualityFallbackMarker = markStall(1_000);
  expect(marker).toEqual({ stalledAt: 1_000, expiresAt: 1_000 + 86_400_000 });
});

it('the marker is active until its expiry and not after', () => {
  const marker = markStall(0);
  expect(isFallbackActive(marker, 86_399_999)).toBe(true);
  expect(isFallbackActive(marker, 86_400_000)).toBe(false);
  expect(isFallbackActive(undefined, 0)).toBe(false);
});
