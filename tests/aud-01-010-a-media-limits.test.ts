import { it, expect } from 'vitest';
import { mediaStageVerdict, mediaFileAllowed, keyframeSize, MEDIA_LIMITS } from '../server/offscreen-media-limits';

// AUD-01-010-A: the offscreen video decoder enforces per-stage timeouts (read 15 min, metadata 2 min, download 8 min,
// decode 2 min), a 500 MiB media file limit, and downscales keyframes so the long side is at most 768 px.
it('names the media limits from the spec', () => {
  expect(MEDIA_LIMITS).toEqual({
    readMs: 900_000,
    metadataMs: 120_000,
    downloadMs: 480_000,
    decodeMs: 120_000,
    fileBytes: 524_288_000,
    keyframeLongSide: 768,
  });
});

it('times out a stage once its limit is reached and not before', () => {
  expect(mediaStageVerdict('metadata', 119_999)).toBe('ok');
  expect(mediaStageVerdict('metadata', 120_000)).toBe('timeout');
  expect(mediaStageVerdict('download', 479_999)).toBe('ok');
  expect(mediaStageVerdict('download', 480_000)).toBe('timeout');
  expect(mediaStageVerdict('decode', 120_000)).toBe('timeout');
  expect(mediaStageVerdict('read', 899_999)).toBe('ok');
  expect(mediaStageVerdict('read', 900_000)).toBe('timeout');
});

it('refuses media over 500 MiB', () => {
  expect(mediaFileAllowed(524_288_000)).toBe(true);
  expect(mediaFileAllowed(524_288_001)).toBe(false);
});

it('downscales a keyframe so the long side is at most 768 px and never upscales', () => {
  expect(keyframeSize(1920, 1080)).toEqual({ width: 768, height: 432 });
  expect(keyframeSize(640, 480)).toEqual({ width: 640, height: 480 });
  expect(keyframeSize(480, 1536)).toEqual({ width: 240, height: 768 });
});
