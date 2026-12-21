// Spec file 01 row 98 (AUD-01-098): cold provider launch semaphore and crash breaker. In memory.

export const LAUNCH_LIMITS = { permits: 2, crashesToTrip: 3, healthyUptimeMs: 120000 } as const;

/** Counting semaphore for cold launches. Waiters are served in arrival order; a release hands its permit over. */
export class LaunchGate {
  private free: number;
  private waiting: Array<() => void> = [];

  constructor(permits: number = LAUNCH_LIMITS.permits) {
    this.free = permits;
  }

  acquire(): Promise<() => void> {
    return new Promise((resolve) => {
      const grant = () => {
        let released = false;
        resolve(() => {
          if (released) return;
          released = true;
          const next = this.waiting.shift();
          if (next) next();
          else this.free++;
        });
      };
      if (this.free > 0) {
        this.free--;
        grant();
      } else {
        this.waiting.push(grant);
      }
    });
  }
}

/** Counts crashes that happen before the launch reached healthy uptime. Enough of them trip launch protection. */
export class LaunchBreaker {
  private quickCrashes = 0;

  crashed(launchedAt: number, crashedAt: number): void {
    if (crashedAt - launchedAt < LAUNCH_LIMITS.healthyUptimeMs) this.quickCrashes += 1;
    else this.quickCrashes = 0;
  }

  healthy(): void {
    this.quickCrashes = 0;
  }

  tripped(): boolean {
    return this.quickCrashes >= LAUNCH_LIMITS.crashesToTrip;
  }
}
