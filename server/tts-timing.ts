// AUD-04-091-A: text-to-speech timings. Pure.
export const TTS_TIMING = { localSynthMs: 120_000, cloudSpeechMs: 60_000, idleReapMs: 60_000 } as const;

export function ttsTimeoutMs(kind: 'local' | 'cloud'): number {
  return kind === 'local' ? TTS_TIMING.localSynthMs : TTS_TIMING.cloudSpeechMs;
}

export function ttsIdleReapDue(lastUsedAt: number, now: number): boolean {
  return now - lastUsedAt >= TTS_TIMING.idleReapMs;
}
