// Spec file 00 row 144 (AUD-01-046): least-recently-used cache of open database handles, capped at 8.
export const CONNECTION_CACHE_LIMIT = 8;

export class ConnectionLru<T> {
  private readonly entries = new Map<string, T>();

  constructor(
    private readonly open: (key: string) => T,
    private readonly close: (handle: T) => void,
    private readonly limit: number = CONNECTION_CACHE_LIMIT,
  ) {}

  get(key: string): T {
    const cached = this.entries.get(key);
    if (cached !== undefined) {
      // Re-insert to mark as most recently used.
      this.entries.delete(key);
      this.entries.set(key, cached);
      return cached;
    }
    while (this.entries.size >= this.limit) {
      const oldestKey = this.entries.keys().next().value as string;
      const oldest = this.entries.get(oldestKey) as T;
      this.entries.delete(oldestKey);
      this.close(oldest);
    }
    const handle = this.open(key);
    this.entries.set(key, handle);
    return handle;
  }

  size(): number {
    return this.entries.size;
  }
}
