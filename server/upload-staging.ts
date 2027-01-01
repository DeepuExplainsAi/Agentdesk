// AUD-04-070-A: browser upload staging pool quotas. Pure bookkeeping; the caller supplies sizes and clocks.

export const MAX_INPUTS_PER_TAB = 10;
export const MB = 1024 * 1024;
export const MAX_TAB_BYTES = 250 * MB;
export const MAX_TOTAL_BYTES = 500 * MB;
export const MAX_FILE_BYTES = 100 * MB;
export const SETTLE_MS = 5000;

export type StageResult = { ok: true } | { ok: false; code: 'file_too_large' | 'too_many_inputs' | 'tab_quota' | 'total_quota' };
export type ReuseResult =
  | { ok: true }
  | { ok: false; code: 'settling'; retryAfterMs: number }
  | { ok: false; code: 'not_staged' };

interface StagedFile {
  size: number;
  mtimeMs: number;
}

export class UploadStagingPool {
  // tabId -> inputId -> staged file
  private readonly tabs = new Map<string, Map<string, StagedFile>>();

  stage(args: { tabId: string; inputId: string; size: number; mtimeMs: number; now: number }): StageResult {
    if (args.size > MAX_FILE_BYTES) return { ok: false, code: 'file_too_large' };
    const inputs = this.tabs.get(args.tabId) ?? new Map<string, StagedFile>();
    const previous = inputs.get(args.inputId);
    const count = inputs.size + (previous ? 0 : 1);
    if (count > MAX_INPUTS_PER_TAB) return { ok: false, code: 'too_many_inputs' };
    const tabBytes = [...inputs.values()].reduce((sum, f) => sum + f.size, 0) - (previous?.size ?? 0);
    if (tabBytes + args.size > MAX_TAB_BYTES) return { ok: false, code: 'tab_quota' };
    let totalBytes = -(previous?.size ?? 0);
    for (const tab of this.tabs.values()) for (const f of tab.values()) totalBytes += f.size;
    if (totalBytes + args.size > MAX_TOTAL_BYTES) return { ok: false, code: 'total_quota' };
    inputs.set(args.inputId, { size: args.size, mtimeMs: args.mtimeMs });
    this.tabs.set(args.tabId, inputs);
    return { ok: true };
  }

  reuse(tabId: string, inputId: string, now: number): ReuseResult {
    const file = this.tabs.get(tabId)?.get(inputId);
    if (!file) return { ok: false, code: 'not_staged' };
    const settled = file.mtimeMs + SETTLE_MS;
    if (now < settled) return { ok: false, code: 'settling', retryAfterMs: settled - now };
    return { ok: true };
  }

  closeTab(tabId: string): void {
    this.tabs.delete(tabId);
  }
}
