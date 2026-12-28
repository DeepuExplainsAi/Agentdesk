// AUD-01-033-A: frame capture sizing, flow limits and payload checks for the live browser view. Pure helpers.

export const FRAME_JPEG_QUALITY = 85;
export const FRAME_DEFAULT = { width: 1280, height: 800 } as const;
export const FRAME_AXIS_MAX = 2048;
export const FRAME_VIEW_PIXELS_MAX = 2_211_840;
export const FRAME_RAW_PIXELS_MAX = 4_194_304;
export const FRAME_FLOW = {
  maxInFlight: 4,
  sendBufferBytes: 4_194_304,
  heldMoveCoalesceMs: 1_000,
  dropUnacked: 120,
  dimensionEntries: 4_096,
} as const;
export const DIALOG_ANSWER_MAX_BYTES = 256;
export const MALFORMED_CLOSE_CODE = 1008;

/**
 * Fits a capture to the limits: each axis at most 2048 px, the view at most 2211840 px. A capture over the raw limit
 * of 4194304 px is downscaled the same way. The aspect ratio is kept.
 */
export function fitCapture(width: number, height: number): { width: number; height: number } {
  let w = Math.min(width, FRAME_AXIS_MAX);
  let h = Math.min(height, FRAME_AXIS_MAX);
  const rawOver = width * height > FRAME_RAW_PIXELS_MAX;
  if (rawOver || w * h > FRAME_VIEW_PIXELS_MAX) {
    const scale = Math.sqrt(FRAME_VIEW_PIXELS_MAX / (w * h));
    w = Math.floor(w * scale);
    h = Math.floor(h * scale);
  }
  return { width: w, height: h };
}

export function dialogAnswerAllowed(answer: string): boolean {
  return Buffer.byteLength(answer, 'utf8') <= DIALOG_ANSWER_MAX_BYTES;
}

// AUD-01-033-B: held-move coalescing. The window opens at the first held move; later moves replace the pending one.
export class HeldMoveCoalescer {
  private pending: { x: number; y: number } | null = null;
  private openedAt = 0;

  /** Queues a held move. Nothing is emitted until the window closes or flush is called. */
  push(point: { x: number; y: number }, now: number): { x: number; y: number }[] {
    if (this.pending === null) this.openedAt = now;
    this.pending = point;
    return [];
  }

  /** Emits the pending move once heldMoveCoalesceMs has passed since the window opened. */
  tick(now: number): { x: number; y: number }[] {
    if (this.pending === null || now - this.openedAt < FRAME_FLOW.heldMoveCoalesceMs) return [];
    return this.flush();
  }

  flush(): { x: number; y: number }[] {
    if (this.pending === null) return [];
    const out = [this.pending];
    this.pending = null;
    return out;
  }
}

// Pointer coordinates must be finite and within the 100000 bound shared with the browser bounds.
export function pointerFrameAllowed(point: { x: number; y: number }): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    Math.abs(point.x) <= 100_000 &&
    Math.abs(point.y) <= 100_000
  );
}
