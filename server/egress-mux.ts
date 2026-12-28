// AUD-01-030-A: egress multiplexer frame types and sliding-window byte credits. Pure. The window size is supplied by
// the caller because the spec names no value.
export const MUX_FRAME_TYPES = ['open', 'opened', 'refused', 'credit', 'data', 'close'] as const;
export type MuxFrameType = (typeof MUX_FRAME_TYPES)[number];

export class CreditWindow {
  private credits: number;

  constructor(private readonly windowBytes: number) {
    if (!(windowBytes > 0)) throw new Error('window must be positive');
    this.credits = windowBytes;
  }

  /** Spends credit for a send; refused when the bytes exceed what is available. */
  consume(bytes: number): 'ok' | 'blocked' {
    if (bytes > this.credits) return 'blocked';
    this.credits -= bytes;
    return 'ok';
  }

  /** Returns credit from a credit frame. The total never exceeds the window. */
  credit(bytes: number): void {
    this.credits = Math.min(this.windowBytes, this.credits + bytes);
  }

  available(): number {
    return this.credits;
  }
}
