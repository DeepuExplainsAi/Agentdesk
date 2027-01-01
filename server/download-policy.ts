// Host-wide browser download limits (spec file 01, section 20). Pure policy: it decides, the caller acts.

export const DOWNLOAD_MAX_CONCURRENT = 4;
export const DOWNLOAD_MAX_BYTES = 2147483648;
export const DOWNLOAD_STALL_MS = 300000;

type Entry = { bytes: number; lastGrowthAt: number };
export type DownloadProgress = 'ok' | 'too-large' | 'stalled' | 'unknown';

export class DownloadPolicy {
  private downloads = new Map<string, Entry>();

  constructor(
    private readonly maxConcurrent = DOWNLOAD_MAX_CONCURRENT,
    private readonly maxBytes = DOWNLOAD_MAX_BYTES,
    private readonly stallMs = DOWNLOAD_STALL_MS,
  ) {}

  begin(id: string, now = Date.now()): 'started' | 'refused' {
    if (this.downloads.size >= this.maxConcurrent) return 'refused';
    this.downloads.set(id, { bytes: 0, lastGrowthAt: now });
    return 'started';
  }

  progress(id: string, bytes: number, now = Date.now()): DownloadProgress {
    const entry = this.downloads.get(id);
    if (!entry) return 'unknown';
    if (bytes > this.maxBytes) return 'too-large';
    if (bytes > entry.bytes) {
      entry.bytes = bytes;
      entry.lastGrowthAt = now;
      return 'ok';
    }
    return now - entry.lastGrowthAt >= this.stallMs ? 'stalled' : 'ok';
  }

  finish(id: string): void {
    this.downloads.delete(id);
  }

  active(): number {
    return this.downloads.size;
  }
}
