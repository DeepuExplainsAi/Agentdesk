// AUD-04-071-A: teach recording safety caps. Pure bookkeeping; the caller supplies the clock and byte counts.

export const MAX_CONCURRENT = 2;
export const MAX_DURATION_MS = 300_000;
export const MAX_BYTES_PER_RECORDING = 104_857_600;
export const MAX_RETAINED_BYTES = 209_715_200;

type Status = 'recording' | 'stopped' | 'retained';

interface Recording {
  tabId: string;
  startedMs: number;
  bytes: number;
  status: Status;
}

export class TeachRecorders {
  private readonly recordings = new Map<string, Recording>();

  start(id: string, tabId: string, now: number): { ok: true } | { ok: false; code: 'concurrent_limit' } {
    if (this.activeCount() >= MAX_CONCURRENT) return { ok: false, code: 'concurrent_limit' };
    this.recordings.set(id, { tabId, startedMs: now, bytes: 0, status: 'recording' });
    return { ok: true };
  }

  append(
    id: string,
    bytes: number,
    now: number,
  ): { ok: true } | { ok: false; stopped: 'duration_limit' | 'size_limit' } {
    const r = this.recordings.get(id);
    if (!r || r.status !== 'recording') return { ok: false, stopped: 'duration_limit' };
    if (now - r.startedMs >= MAX_DURATION_MS) {
      r.status = 'stopped';
      return { ok: false, stopped: 'duration_limit' };
    }
    if (r.bytes + bytes > MAX_BYTES_PER_RECORDING) {
      r.status = 'stopped';
      return { ok: false, stopped: 'size_limit' };
    }
    r.bytes += bytes;
    return { ok: true };
  }

  retain(id: string): { ok: true } | { ok: false; code: 'retained_limit' } {
    const r = this.recordings.get(id);
    if (!r) return { ok: false, code: 'retained_limit' };
    if (this.retainedBytes() + r.bytes > MAX_RETAINED_BYTES) return { ok: false, code: 'retained_limit' };
    r.status = 'retained';
    return { ok: true };
  }

  status(id: string): Status | undefined {
    return this.recordings.get(id)?.status;
  }

  /** Closing a tab discards its in-progress buffers; retained artifacts stay. */
  closeTab(tabId: string): void {
    for (const [id, r] of this.recordings) {
      if (r.tabId === tabId && r.status !== 'retained') this.recordings.delete(id);
    }
  }

  private activeCount(): number {
    let n = 0;
    for (const r of this.recordings.values()) if (r.status === 'recording') n++;
    return n;
  }

  private retainedBytes(): number {
    let n = 0;
    for (const r of this.recordings.values()) if (r.status === 'retained') n += r.bytes;
    return n;
  }
}
