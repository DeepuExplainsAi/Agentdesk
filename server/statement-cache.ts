// Spec file 00, row 260: bounded prepared-statement cache. Least recently used entries are dropped past capacity.
export class StatementCache<T> {
  private entries = new Map<string, T>();
  constructor(
    readonly capacity: number,
    private prepare: (sql: string) => T,
  ) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new Error('Capacity must be a positive whole number');
  }
  get size() {
    return this.entries.size;
  }
  get(sql: string): T {
    const hit = this.entries.get(sql);
    if (hit !== undefined) {
      this.entries.delete(sql);
      this.entries.set(sql, hit);
      return hit;
    }
    const statement = this.prepare(sql);
    this.entries.set(sql, statement);
    if (this.entries.size > this.capacity) {
      const oldest = this.entries.keys().next().value as string;
      this.entries.delete(oldest);
    }
    return statement;
  }
}
