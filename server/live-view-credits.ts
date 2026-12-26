// Spec file 01, section 6.1 row 4: live browser view frame credits and pointer move hold. Pure.
import { MOVE_COALESCE_MS } from './session-slots';

export const LIVE_FRAMES_IN_FLIGHT = 4;

export class FrameCredits {
  private used = 0;

  constructor(private readonly limit: number) {}

  get inFlight() {
    return this.used;
  }

  tryTake(): boolean {
    if (this.used >= this.limit) return false;
    this.used += 1;
    return true;
  }

  ack() {
    this.used = Math.max(0, this.used - 1);
  }
}

/** A pointer move is sent only when the hold has passed since the last sent move. */
export function moveSendDue(lastSentAt: number, now: number): boolean {
  return now - lastSentAt >= MOVE_COALESCE_MS;
}
