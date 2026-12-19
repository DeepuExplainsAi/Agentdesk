// Spec file 01, section 8.9: sustained-threshold alert with hysteresis and repeat suppression. Pure.
export const WATCH_SAMPLE_MS = 60000;
export const WATCH_READINGS = 5;
export const WATCH_CLEAR_MARGIN = 5;
export const WATCH_REPEAT_SUPPRESS_MS = 24 * 3600000;

export class ThresholdWatch {
  private run = 0;
  private raised = false;
  private lastRaisedAt: number | null = null;

  constructor(private readonly threshold: number) {}

  sample(value: number, now: number): 'none' | 'raise' | 'clear' {
    if (this.raised) {
      if (value < this.threshold - WATCH_CLEAR_MARGIN) {
        this.raised = false;
        this.run = 0;
        return 'clear';
      }
      return 'none';
    }
    if (value < this.threshold) {
      this.run = 0;
      return 'none';
    }
    this.run += 1;
    if (this.run < WATCH_READINGS) return 'none';
    if (this.lastRaisedAt !== null && now - this.lastRaisedAt < WATCH_REPEAT_SUPPRESS_MS) return 'none';
    this.raised = true;
    this.lastRaisedAt = now;
    return 'raise';
  }
}
