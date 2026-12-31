// Spec file 01 row (AUD-01-015), slice A: reference-counted debugger leases per tab. Instrumentation attaches lazily on the
// first lease and detaches when the count returns to zero, unless a retained reason (dialog listener, geolocation
// override, capture) still holds the tab open. Each lease handle releases once; repeats are no-ops.
export type RetainReason = 'dialog' | 'geolocation' | 'capture';

export type LeaseHooks = {
  attach: (tabId: string) => void;
  detach: (tabId: string) => void;
};

export class DebuggerLeases {
  private readonly counts = new Map<string, number>();
  private readonly retained = new Map<string, Set<RetainReason>>();
  private readonly attached = new Set<string>();

  constructor(private readonly hooks: LeaseHooks) {}

  /** Takes one lease on the tab. The returned function releases it; calling it again does nothing. */
  acquire(tabId: string): () => void {
    this.counts.set(tabId, (this.counts.get(tabId) ?? 0) + 1);
    this.settle(tabId);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.counts.set(tabId, Math.max(0, (this.counts.get(tabId) ?? 0) - 1));
      this.settle(tabId);
    };
  }

  /** Holds the tab open for a reason until the returned function is called. */
  retain(tabId: string, reason: RetainReason): () => void {
    const reasons = this.retained.get(tabId) ?? new Set<RetainReason>();
    reasons.add(reason);
    this.retained.set(tabId, reasons);
    this.settle(tabId);
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      reasons.delete(reason);
      if (reasons.size === 0) this.retained.delete(tabId);
      this.settle(tabId);
    };
  }

  isAttached(tabId: string): boolean {
    return this.attached.has(tabId);
  }

  private settle(tabId: string) {
    const wanted = (this.counts.get(tabId) ?? 0) > 0 || (this.retained.get(tabId)?.size ?? 0) > 0;
    if (wanted && !this.attached.has(tabId)) {
      this.attached.add(tabId);
      this.hooks.attach(tabId);
    } else if (!wanted && this.attached.has(tabId)) {
      this.attached.delete(tabId);
      this.counts.delete(tabId);
      this.hooks.detach(tabId);
    }
  }
}
