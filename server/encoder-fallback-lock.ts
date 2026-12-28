// AUD-01-113-A: a hardware encoder failure locks the software encoder for 7 days. Pure.
export const ENCODER_FALLBACK_LOCK_MS = 7 * 24 * 60 * 60 * 1000;

export function encoderChoice(input: { hardwareFailedAt: number | undefined; now: number }): 'hardware' | 'software' {
  if (input.hardwareFailedAt === undefined) return 'hardware';
  return input.now - input.hardwareFailedAt < ENCODER_FALLBACK_LOCK_MS ? 'software' : 'hardware';
}
