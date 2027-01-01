// Spec file 00 row 267: screencast frame pacing. Pure. The caller supplies the interval (the spec gives no number).

/** One frame is in flight at a time; a frame inside the minimum interval is dropped, not queued. */
export function shouldSendFrame(input: {
  lastSentAt: number | null;
  now: number;
  minIntervalMs: number;
  awaitingAck: boolean;
}): boolean {
  if (!Number.isFinite(input.minIntervalMs) || input.minIntervalMs <= 0)
    throw new Error('Frame interval must be a positive number');
  if (input.awaitingAck) return false;
  if (input.lastSentAt === null) return true;
  return input.now - input.lastSentAt >= input.minIntervalMs;
}
