import { it, expect } from 'vitest';
import { TTS_TIMING, ttsTimeoutMs, ttsIdleReapDue } from '../server/tts-timing';

// AUD-04-091-A: text-to-speech timeouts. Local synthesis times out at 120000 ms and cloud speech at 60000 ms. The idle
// synthesis host is reaped after 60000 ms without use.
it('names the TTS timings', () => {
  expect(TTS_TIMING).toEqual({ localSynthMs: 120_000, cloudSpeechMs: 60_000, idleReapMs: 60_000 });
});

it('uses 120000 ms for local synthesis and 60000 ms for cloud speech', () => {
  expect(ttsTimeoutMs('local')).toBe(120_000);
  expect(ttsTimeoutMs('cloud')).toBe(60_000);
});

it('reaps the idle synthesis host after 60000 ms of inactivity', () => {
  expect(ttsIdleReapDue(1_000, 60_999)).toBe(false);
  expect(ttsIdleReapDue(1_000, 61_000)).toBe(true);
});
