// AUD-04-097-A: frame-progression watchdog for one remote desktop viewer stream. Pure bookkeeping; the caller
// supplies the clock and reports decoded frames and decoder failure.

export const FIRST_FRAME_MS = 60_000;
export const MID_STREAM_MS = 20_000;

export type WatchdogState =
  | { state: 'ok' }
  | { state: 'stalled'; reason: 'first_frame' | 'mid_stream' }
  | { state: 'decoder_failed' };

export class FrameWatchdog {
  private lastFrameMs: number | null = null;

  constructor(private readonly startedMs: number) {}

  onFrame(now: number): void {
    this.lastFrameMs = now;
  }

  check(now: number, decoderFailedPermanently: boolean): WatchdogState {
    if (decoderFailedPermanently) return { state: 'decoder_failed' };
    if (this.lastFrameMs === null) {
      return now - this.startedMs >= FIRST_FRAME_MS ? { state: 'stalled', reason: 'first_frame' } : { state: 'ok' };
    }
    return now - this.lastFrameMs >= MID_STREAM_MS ? { state: 'stalled', reason: 'mid_stream' } : { state: 'ok' };
  }
}
