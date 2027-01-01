// Spec file 01 row 91 (AUD-01-091): repository loop guards and media semaphores. In memory.
import { LaunchGate } from './launch-gate';

export const REPO_GUARD = { runsPerTarget: 3, windowMs: 10 * 60 * 1000, selfSuppressMs: 60 * 60 * 1000 } as const;

export class RepositoryLoopGuard {
  private runs = new Map<string, number[]>();
  private botActions = new Map<string, number>();

  /** Allows an automated run on an issue or PR unless 3 runs already fall inside the last 10 minutes. */
  allowRun(target: string, now: number): boolean {
    const recent = (this.runs.get(target) ?? []).filter((t) => now - t < REPO_GUARD.windowMs);
    if (recent.length >= REPO_GUARD.runsPerTarget) {
      this.runs.set(target, recent);
      return false;
    }
    recent.push(now);
    this.runs.set(target, recent);
    return true;
  }

  /** The bot acted on this target; events it causes are self-initiated for the suppression period. */
  botActed(target: string, now: number): void {
    this.botActions.set(target, now);
  }

  suppressesSelfEvent(target: string, now: number): boolean {
    const last = this.botActions.get(target);
    return last !== undefined && now - last < REPO_GUARD.selfSuppressMs;
  }
}

/** Media work runs under two semaphores: 4 credit tasks and 2 subscription tasks. */
export function mediaSemaphores(): { credit: LaunchGate; subscription: LaunchGate } {
  return { credit: new LaunchGate(4), subscription: new LaunchGate(2) };
}
