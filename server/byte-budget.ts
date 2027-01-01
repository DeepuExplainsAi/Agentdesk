// Spec file 01, section 6.1 rows 2 and 5: byte budgets for proxy buffers and caches. Pure.
export const VIEWER_REQUEST_CAP = 2 * 1024 * 1024;
export const VIEWER_SIGNAL_CAP = 1024 * 1024;
export const VIEWER_ASSET_CAP = 32 * 1024 * 1024;
export const CLIPBOARD_PASTE_CAP = 1024 * 1024;

export class ByteBudget {
  private current = 0;

  constructor(private readonly limit: number) {}

  get used() {
    return this.current;
  }

  /** Reserves bytes if they fit under the limit. Returns false (and reserves nothing) when they do not. */
  reserve(bytes: number): boolean {
    if (!Number.isInteger(bytes) || bytes < 0) throw new Error('Bytes must be a whole number of 0 or more');
    if (this.current + bytes > this.limit) return false;
    this.current += bytes;
    return true;
  }

  release(bytes: number) {
    if (!Number.isInteger(bytes) || bytes < 0) throw new Error('Bytes must be a whole number of 0 or more');
    this.current = Math.max(0, this.current - bytes);
  }
}
