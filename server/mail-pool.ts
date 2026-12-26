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
  /** `broken` discards the client (for example after a protocol error) instead of returning it to the pool. */
  release(broken?: boolean): void;
}

interface Entry<T> {
  client: T;
  inUse: boolean;
  idleSince: number;
  /** Set by reset() on a client that is in use: it is closed on release instead of being reused. */
  retired: boolean;
}

interface Waiter<T> {
  id: string;
  resolve(lease: Lease<T>): void;
  reject(error: unknown): void;
}

export interface MailPoolOptions<T> {
  protocol: MailProtocol;
  max: number;
  now(): number;
  open(): Promise<T>;
  close(client: T): void;
  onThrottle(notice: { waiterId: string; code: 'throttled'; retryAfterMs: number }): void;
  /** Idle clients for which this returns false are closed and never handed out. */
  usable?(client: T): boolean;
  /** A failed open freezes growth only when this returns true (default: every failure). */
  freezes?(error: unknown): boolean;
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
    this.dropUnusable();
    const idle = this.entries.find((e) => !e.inUse);
    if (idle) {
      idle.inUse = true;
      return this.lease(idle);
    }
    if (this.entries.length < this.options.max) return this.lease(await this.openEntry());
    return new Promise<Lease<T>>((resolve, reject) => {
      this.waiters.push({ id: `waiter-${++this.waiterSeq}`, resolve, reject });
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

  /** Closes idle clients now; clients in use are closed when they are released. */
  reset(): void {
    this.entries = this.entries.filter((entry) => {
      if (entry.inUse) {
        entry.retired = true;
        return true;
      }
      this.options.close(entry.client);
      return false;
    });
  }

  private dropUnusable(): void {
    const usable = this.options.usable;
    if (!usable) return;
    this.entries = this.entries.filter((entry) => {
      if (entry.inUse || usable(entry.client)) return true;
      this.options.close(entry.client);
      return false;
    });
  }

  private async openEntry(): Promise<Entry<T>> {
    const now = this.options.now();
    if (!canGrowPool({ lastFailedAt: this.lastFailedAt, now }))
      throw new PublicError('Mail connection is cooling down after a failed attempt; retry shortly');
    let client: T;
    try {
      client = await this.options.open();
    } catch (error) {
      if (!this.options.freezes || this.options.freezes(error)) this.lastFailedAt = this.options.now();
      throw error;
    }
    const entry: Entry<T> = { client, inUse: true, idleSince: 0, retired: false };
    this.entries.push(entry);
    return entry;
  }

  private discard(entry: Entry<T>): void {
    this.entries = this.entries.filter((e) => e !== entry);
    this.options.close(entry.client);
    // A queued caller must not wait for a release that will never come: give it a fresh client.
    const next = this.waiters.shift();
    if (!next) return;
    this.openEntry().then(
      (fresh) => next.resolve(this.lease(fresh)),
      (error) => next.reject(error),
    );
  }

  private lease(entry: Entry<T>): Lease<T> {
    let done = false;
    return {
      client: entry.client,
      release: (broken = false) => {
        if (done) return;
        done = true;
        if (broken || entry.retired) {
          this.discard(entry);
          return;
        }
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
