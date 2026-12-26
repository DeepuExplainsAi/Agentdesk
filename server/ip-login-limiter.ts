// Spec file 01, section 6.1 row 1: sign-in failures per IP address. Pure, in memory.
export const LOGIN_FAILURE_LIMIT = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_TABLE_LIMIT = 10000;

type Record_ = { count: number; windowStart: number };

export class IpLoginLimiter {
  private readonly table = new Map<string, Record_>();

  get size() {
    return this.table.size;
  }

  recordFailure(ip: string, now: number) {
    const current = this.table.get(ip);
    if (!current || now - current.windowStart > LOGIN_WINDOW_MS) {
      this.table.delete(ip);
      this.table.set(ip, { count: 1, windowStart: now });
    } else {
      current.count += 1;
      // Keep insertion order fresh so the oldest entry is evicted first.
      this.table.delete(ip);
      this.table.set(ip, current);
    }
    while (this.table.size > LOGIN_TABLE_LIMIT) {
      const oldest = this.table.keys().next().value;
      if (oldest === undefined) break;
      this.table.delete(oldest);
    }
  }

  recordSuccess(ip: string) {
    this.table.delete(ip);
  }

  isBlocked(ip: string, now: number): boolean {
    const current = this.table.get(ip);
    if (!current) return false;
    if (now - current.windowStart > LOGIN_WINDOW_MS) return false;
    return current.count >= LOGIN_FAILURE_LIMIT;
  }
}
