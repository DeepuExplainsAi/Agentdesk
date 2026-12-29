// AUD-04-092-A: speech transcription input checks and idle eviction. Pure.
export const TRANSCRIPTION = { transcriptCapChars: 100_000, recognizerIdleMs: 300_000, vadIdleMs: 60_000 } as const;

export function wavFramingOk(bytes: Buffer): boolean {
  if (bytes.length < 12) return false;
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
}

/** PCM data must be whole 16-bit samples, so its byte length is even. */
export function pcmAligned(byteLength: number): boolean {
  return byteLength % 2 === 0;
}

export function transcriptWithinCap(text: string): boolean {
  return text.length <= TRANSCRIPTION.transcriptCapChars;
}

export function idleEvictionDue(kind: 'recognizer' | 'vad', lastUsedAt: number, now: number): boolean {
  const idle = kind === 'vad' ? TRANSCRIPTION.vadIdleMs : TRANSCRIPTION.recognizerIdleMs;
  return now - lastUsedAt >= idle;
}
