import { it, expect } from 'vitest';
import { wavFramingOk, pcmAligned, transcriptWithinCap, TRANSCRIPTION, idleEvictionDue } from '../server/transcription-input';

// AUD-04-092-A: speech transcription input checks. A WAV must start with RIFF and carry WAVE at offset 8. PCM data must
// be a whole number of 16-bit samples (even byte length). Transcripts are capped at 100000 characters. Heavy recognizers
// are evicted after 300000 ms idle and voice-activity detectors after 60000 ms.
it('names the transcription limits', () => {
  expect(TRANSCRIPTION).toEqual({
    transcriptCapChars: 100_000,
    recognizerIdleMs: 300_000,
    vadIdleMs: 60_000,
  });
});

it('accepts a RIFF/WAVE header and rejects other framing', () => {
  const ok = Buffer.alloc(12);
  ok.write('RIFF', 0, 'ascii');
  ok.write('WAVE', 8, 'ascii');
  expect(wavFramingOk(ok)).toBe(true);
  const bad = Buffer.from(ok);
  bad.write('RIFX', 0, 'ascii');
  expect(wavFramingOk(bad)).toBe(false);
  expect(wavFramingOk(Buffer.alloc(4))).toBe(false);
});

it('requires an even PCM byte length', () => {
  expect(pcmAligned(4_000)).toBe(true);
  expect(pcmAligned(4_001)).toBe(false);
});

it('caps transcripts at 100000 characters', () => {
  expect(transcriptWithinCap('a'.repeat(100_000))).toBe(true);
  expect(transcriptWithinCap('a'.repeat(100_001))).toBe(false);
});

it('evicts recognizers after 300000 ms idle and voice-activity detectors after 60000 ms', () => {
  expect(idleEvictionDue('recognizer', 0, 299_999)).toBe(false);
  expect(idleEvictionDue('recognizer', 0, 300_000)).toBe(true);
  expect(idleEvictionDue('vad', 0, 60_000)).toBe(true);
  expect(idleEvictionDue('vad', 0, 59_999)).toBe(false);
});
