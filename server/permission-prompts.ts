// AUD-04-073-A: browser permission prompts. Geolocation prompts auto-deny after 600000 ms with no user activity.
// Pure bookkeeping: the caller supplies the clock and reports activity.

export const GEOLOCATION_IDLE_DENY_MS = 600_000;

export type PromptStatus = 'pending' | 'allowed' | 'denied';

interface Prompt {
  kind: string;
  status: PromptStatus;
  lastActivityMs: number;
}

export class PermissionPromptTracker {
  private readonly prompts = new Map<string, Prompt>();

  open(id: string, kind: string, now: number): void {
    this.prompts.set(id, { kind, status: 'pending', lastActivityMs: now });
  }

  /** User activity on the prompt restarts its idle clock. */
  touch(id: string, now: number): void {
    const p = this.prompts.get(id);
    if (p && p.status === 'pending') p.lastActivityMs = now;
  }

  answer(id: string, status: 'allowed' | 'denied'): void {
    const p = this.prompts.get(id);
    if (p && p.status === 'pending') p.status = status;
  }

  status(id: string): PromptStatus | undefined {
    return this.prompts.get(id)?.status;
  }

  /** Denies every pending geolocation prompt idle for the full window. Returns the ids denied now. */
  sweep(now: number): string[] {
    const denied: string[] = [];
    for (const [id, p] of this.prompts) {
      if (p.status !== 'pending' || p.kind !== 'geolocation') continue;
      if (now - p.lastActivityMs >= GEOLOCATION_IDLE_DENY_MS) {
        p.status = 'denied';
        denied.push(id);
      }
    }
    return denied;
  }
}
