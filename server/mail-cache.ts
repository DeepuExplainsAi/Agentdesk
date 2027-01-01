// AUD-01-105-A: mail sync cache limits and LRU. Pure.
export const MAIL_CACHE = {
  maxHeaders: 5_000,
  maxMessages: 120,
  maxThreads: 400,
  ramCapBytes: 48 * 1024 * 1024,
  diskSnapshotCapBytes: 24 * 1024 * 1024,
  snapshotDebounceMs: 5_000,
  prefetchThreads: 20,
} as const;

/** Bounded least-recently-used map. get() and set() both mark an entry as most recent. */
export class LruCache<K, V> {
  private readonly map = new Map<K, V>();
  constructor(private readonly limit: number) {}

  get size(): number {
    return this.map.size;
  }

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key) as V;
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.limit) this.map.delete(this.map.keys().next().value as K);
  }
}

/** The snapshot is saved once the cache has changed and then stayed quiet for the debounce window. */
export function snapshotDue(state: { dirty: boolean; lastChangeAt: number }, now: number): boolean {
  return state.dirty && now - state.lastChangeAt >= MAIL_CACHE.snapshotDebounceMs;
}

export function prefetchTargets<T>(threadsByRecency: T[]): T[] {
  return threadsByRecency.slice(0, MAIL_CACHE.prefetchThreads);
}

export function ramWithinCap(bytes: number): boolean {
  return bytes <= MAIL_CACHE.ramCapBytes;
}
