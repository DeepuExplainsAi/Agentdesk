// Spec file 04, row 185: mail connection pool. Uses the policy functions in mail-pool-policy.ts.
import { PublicError } from './public-error';
import {
  canGrowPool,
  shouldEvictIdleSpare,
  throttleNoticesFor,
  type MailProtocol,
} from './mail-pool-policy';

export interface Lease<T> {
  client: T;
  release(): void;
}

interface Entry<T> {
  client: T;
  inUse: boolean;
  idleSince: number;
}

interface Waiter<T> {
  id: string;
  resolve(lease: Lease<T>): void;
}

export interface MailPoolOptions<T> {
  protocol: MailProtocol;
  max: number;
  now(): number;
  open(): Promise<T>;
  close(client: T): void;
  onThrottle(notice: { waiterId: string; code: 'throttled'; retryAfterMs: number }): void;
}

export class MailPool<T> {
  private entries: Entry<T>[] = [];
  private waiters: Waiter<T>[] = [];
  private lastFailedAt: number | undefined;
  private waiterSeq = 0;

  constructor(private readonly options: MailPoolOptions<T>) {}

  size(): number {
    return this.entries.length;
  }

  async acquire(): Promise<Lease<T>> {
    const idle = this.entries.find((e) => !e.inUse);
    if (idle) {
      idle.inUse = true;
      return this.lease(idle);
    }
    if (this.entries.length < this.options.max) {
      const now = this.options.now();
      if (!canGrowPool({ lastFailedAt: this.lastFailedAt, now }))
        throw new PublicError('Mail connection is cooling down after a failed attempt; retry shortly');
      let client: T;
      try {
        client = await this.options.open();
      } catch (error) {
        this.lastFailedAt = this.options.now();
        throw error;
      }
      const entry: Entry<T> = { client, inUse: true, idleSince: 0 };
      this.entries.push(entry);
      return this.lease(entry);
    }
    return new Promise<Lease<T>>((resolve) => {
      this.waiters.push({ id: `waiter-${++this.waiterSeq}`, resolve });
    });
  }

  /** Each queued waiter gets one throttled notice carrying the delay. */
  throttle(retryAfterMs: number): void {
    for (const notice of throttleNoticesFor(
      this.waiters.map((w) => w.id),
      retryAfterMs,
    ))
      this.options.onThrottle(notice);
  }

  /** Closes idle spares that are strictly past their protocol limit. */
  sweep(): void {
    const now = this.options.now();
    this.entries = this.entries.filter((entry) => {
      const evict = shouldEvictIdleSpare({
        protocol: this.options.protocol,
        idleSince: entry.idleSince,
        now,
        inUse: entry.inUse,
      });
      if (evict) this.options.close(entry.client);
      return !evict;
    });
  }

  private lease(entry: Entry<T>): Lease<T> {
    let done = false;
    return {
      client: entry.client,
      release: () => {
        if (done) return;
        done = true;
        const next = this.waiters.shift();
        if (next) {
          next.resolve(this.lease(entry));
          return;
        }
        entry.inUse = false;
        entry.idleSince = this.options.now();
      },
    };
  }
}
