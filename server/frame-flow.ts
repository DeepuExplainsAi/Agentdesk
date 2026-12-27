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
