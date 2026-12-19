// Spec file 01, section 8.9: priority-sorted sequential teardown (0 to 130). Pure logic with injected timeouts.

export const TEARDOWN_STEP_TIMEOUT_MS = 10000;
export const TEARDOWN_ABANDONED_WAIT_MS = 5000;
export const DATABASE_TEARDOWN_PRIORITY = 130;

type Step = { priority: number; name: string; run: () => Promise<void> };

export class TeardownRegistry {
  private steps: Step[] = [];
  private locked = false;
  private abandoned: Promise<unknown>[] = [];
  private readonly stepTimeoutMs: number;
  private readonly abandonedWaitMs: number;

  constructor(options: { stepTimeoutMs?: number; abandonedWaitMs?: number } = {}) {
    this.stepTimeoutMs = options.stepTimeoutMs ?? TEARDOWN_STEP_TIMEOUT_MS;
    this.abandonedWaitMs = options.abandonedWaitMs ?? TEARDOWN_ABANDONED_WAIT_MS;
  }

  get abandonedCount() {
    return this.abandoned.length;
  }

  register(priority: number, name: string, run: () => Promise<void>) {
    if (this.locked) throw new Error('Teardown registry is locked');
    // The spec lists fractional priorities (for example 9.8, 40.5, 110.25), so any finite value from 0 to 130 is valid.
    if (!Number.isFinite(priority) || priority < 0 || priority > DATABASE_TEARDOWN_PRIORITY)
      throw new Error('Teardown priority must be a finite number from 0 to 130');
    this.steps.push({ priority, name, run });
  }

  /** Locks registration and runs each step in ascending priority. Returns the order the steps started. */
  async run(): Promise<string[]> {
    this.locked = true;
    const ordered = [...this.steps].sort((a, b) => a.priority - b.priority);
    const started: string[] = [];
    for (const step of ordered) {
      started.push(step.name);
      if (step.priority === DATABASE_TEARDOWN_PRIORITY) await this.waitForAbandoned();
      const work = step.run().catch(() => undefined);
      const outcome = await this.race(work, this.stepTimeoutMs);
      if (outcome === 'timeout') this.abandoned.push(work);
    }
    return started;
  }

  private waitForAbandoned(): Promise<void> {
    if (this.abandoned.length === 0) return Promise.resolve();
    return this.race(Promise.allSettled(this.abandoned), this.abandonedWaitMs).then(() => undefined);
  }

  private race(work: Promise<unknown>, ms: number): Promise<'done' | 'timeout'> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), ms);
    });
    return Promise.race([work.then(() => 'done' as const), limit]).finally(() => clearTimeout(timer));
  }
}
