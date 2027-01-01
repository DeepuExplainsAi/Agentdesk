import { it, expect } from 'vitest';
import { AUDIO_SERVER, transcriptionTimeoutMs, modelPayloadAllowed, replyBufferAllowed } from '../server/audio-server-limits';

// AUD-01-104-A: self-hosted audio server limits. Endpoint probes time out at 8 s; model payloads are capped at 1 MiB;
// transcription waits 120 s plus 1 s per second of audio; a reply buffer holds at most 32 MiB.
it('names the audio server limits', () => {
  expect(AUDIO_SERVER).toEqual({
    probeTimeoutMs: 8_000,
    modelPayloadCapBytes: 1024 * 1024,
    transcriptionBaseMs: 120_000,
    transcriptionPerAudioSecondMs: 1_000,
    replyBufferCapBytes: 32 * 1024 * 1024,
  });
});

it('scales the transcription timeout with audio length', () => {
  expect(transcriptionTimeoutMs(0)).toBe(120_000);
  expect(transcriptionTimeoutMs(90)).toBe(210_000);
});

it('caps model payloads at 1 MiB and reply buffers at 32 MiB', () => {
  expect(modelPayloadAllowed(1024 * 1024)).toBe(true);
  expect(modelPayloadAllowed(1024 * 1024 + 1)).toBe(false);
  expect(replyBufferAllowed(32 * 1024 * 1024)).toBe(true);
  expect(replyBufferAllowed(32 * 1024 * 1024 + 1)).toBe(false);
});
