// AUD-01-104-A: self-hosted audio server limits. Pure.
export const AUDIO_SERVER = {
  probeTimeoutMs: 8_000,
  modelPayloadCapBytes: 1024 * 1024,
  transcriptionBaseMs: 120_000,
  transcriptionPerAudioSecondMs: 1_000,
  replyBufferCapBytes: 32 * 1024 * 1024,
} as const;

export function transcriptionTimeoutMs(audioSeconds: number): number {
  return AUDIO_SERVER.transcriptionBaseMs + AUDIO_SERVER.transcriptionPerAudioSecondMs * Math.max(0, audioSeconds);
}

export function modelPayloadAllowed(bytes: number): boolean {
  return bytes <= AUDIO_SERVER.modelPayloadCapBytes;
}

export function replyBufferAllowed(bytes: number): boolean {
  return bytes <= AUDIO_SERVER.replyBufferCapBytes;
}
