// Spec file 01, section 8.9: headless boot hang guard. Pure decision; the caller polls every BOOT_HANG_POLL_MS.
export const BOOT_HANG_LIMIT_MS = 15 * 60 * 1000;
export const BOOT_HANG_POLL_MS = 60 * 1000;

export function bootHangAction(input: {
  startedAt: number;
  now: number;
  ready: boolean;
  restartedBootId: string | null;
  bootId: string;
}): 'none' | 'wait' | 'restart' {
  if (input.ready) return 'none';
  if (input.now - input.startedAt <= BOOT_HANG_LIMIT_MS) return 'wait';
  if (input.restartedBootId === input.bootId) return 'none';
  return 'restart';
}
