// AUD-04-020-A: Windows graphics crash circuit breaker. Pure bookkeeping; the caller supplies the clock.

export const AV_EXIT_CODE = -2147483645;
export const CRASH_BURST = { count: 10, windowMs: 60_000 } as const;
export const REPEAT_FAILURES = { count: 6, windowMs: 1_800_000 } as const;
export const AV_LOAD_ATTEMPTS = 3;

export type BreakerAction =
  | { action: 'none' }
  | { action: 'software' }
  | { action: 'terminate'; reason: 'unrecoverable_graphics' };

function countWithin(times: number[], now: number, windowMs: number): number {
  return times.filter((t) => now - t <= windowMs && now >= t).length;
}

export class GraphicsBreaker {
  private failures: number[] = [];
  private software = false;
  private failuresSinceSoftware: number[] = [];

  recordFailure(now: number): BreakerAction {
    this.failures.push(now);
    if (this.software) {
      this.failuresSinceSoftware.push(now);
      if (countWithin(this.failuresSinceSoftware, now, CRASH_BURST.windowMs) >= CRASH_BURST.count) {
        return { action: 'terminate', reason: 'unrecoverable_graphics' };
      }
      return { action: 'none' };
    }
    const burst = countWithin(this.failures, now, CRASH_BURST.windowMs) >= CRASH_BURST.count;
    const repeated = countWithin(this.failures, now, REPEAT_FAILURES.windowMs) >= REPEAT_FAILURES.count;
    return burst || repeated ? { action: 'software' } : { action: 'none' };
  }

  /** Called after the switch to software rasterization. */
  onSoftwareMode(): void {
    this.software = true;
    this.failuresSinceSoftware = [];
  }
}

export function isAntivirusSandboxCrash(args: {
  exitCode: number;
  diedImmediately: boolean;
  loadAttempt: number;
}): boolean {
  return args.exitCode === AV_EXIT_CODE && args.diedImmediately && args.loadAttempt <= AV_LOAD_ATTEMPTS;
}
