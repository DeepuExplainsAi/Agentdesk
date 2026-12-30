// Spec file 01 row 033: frame send gate and rolling dimension history. Pure.
import { FRAME_FLOW } from './frame-flow';

/** send while under the in-flight and buffer limits; hold at the limit; drop once 120 frames are unacknowledged. */
export function frameSendDecision(input: {
  inFlight: number;
  bufferedBytes: number;
  unacked: number;
}): 'send' | 'hold' | 'drop' {
  if (input.unacked >= FRAME_FLOW.dropUnacked) return 'drop';
  if (input.inFlight >= FRAME_FLOW.maxInFlight) return 'hold';
  if (input.bufferedBytes >= FRAME_FLOW.sendBufferBytes) return 'hold';
  return 'send';
}

/** Rolling dimension history capped at FRAME_FLOW.dimensionEntries; the oldest entry is dropped first. */
export class RollingDimensions {
  private readonly items: { width: number; height: number }[] = [];
  push(entry: { width: number; height: number }) {
    this.items.push(entry);
    if (this.items.length > FRAME_FLOW.dimensionEntries) this.items.shift();
  }
  size() {
    return this.items.length;
  }
  oldest() {
    return this.items[0];
  }
}
