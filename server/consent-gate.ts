// AUD-04-100-A: host consent gate for remote desktop requests. Pure state machine; the caller supplies the clock.

export const CONSENT_TIMEOUT_MS = 30_000;

export type ConsentStatus = 'approved' | 'pending' | 'refused';
export type RefusalReason = 'timeout' | 'declined';

interface Request {
  status: ConsentStatus;
  deadlineMs: number;
  reason?: RefusalReason;
}

export class ConsentGate {
  private readonly requests = new Map<string, Request>();

  request(args: { id: string; now: number; askOnThisComputer: boolean }): ConsentStatus {
    const status: ConsentStatus = args.askOnThisComputer ? 'pending' : 'approved';
    this.requests.set(args.id, { status, deadlineMs: args.now + CONSENT_TIMEOUT_MS });
    return status;
  }

  /** A human confirms. A confirmation at or after the deadline refuses the request instead. */
  confirm(id: string, now: number): ConsentStatus {
    const r = this.requests.get(id);
    if (!r || r.status !== 'pending') return r?.status ?? 'refused';
    if (now >= r.deadlineMs) {
      this.refuse(r, 'timeout');
    } else {
      r.status = 'approved';
    }
    return r.status;
  }

  decline(id: string): void {
    const r = this.requests.get(id);
    if (r && r.status === 'pending') this.refuse(r, 'declined');
  }

  /** Refuses every pending request whose window has closed. Returns the ids refused now. */
  sweep(now: number): string[] {
    const refused: string[] = [];
    for (const [id, r] of this.requests) {
      if (r.status === 'pending' && now >= r.deadlineMs) {
        this.refuse(r, 'timeout');
        refused.push(id);
      }
    }
    return refused;
  }

  status(id: string): ConsentStatus | undefined {
    return this.requests.get(id)?.status;
  }

  refusalReason(id: string): RefusalReason | undefined {
    return this.requests.get(id)?.reason;
  }

  private refuse(r: Request, reason: RefusalReason): void {
    r.status = 'refused';
    r.reason = reason;
  }
}
