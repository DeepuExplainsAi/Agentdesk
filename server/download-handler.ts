import { mkdirSync, statSync, unlinkSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DownloadPolicy } from './download-policy';

// The subset of the Playwright Download object this handler uses.
export type DownloadLike = {
  suggestedFilename(): string;
  path(): Promise<string>;
  saveAs(path: string): Promise<void>;
  cancel(): Promise<void>;
};

export const DOWNLOAD_ABORT_NOTICE =
  'Download stopped: it exceeded the size limit or stalled. Download it in a standalone browser instead.';

// Keep the agent-supplied name to a safe leaf: no directories, no control characters, bounded length.
export function safeDownloadName(suggested: string): string {
  const leaf = basename(String(suggested || '').replace(/\\/g, '/')) || 'download';
  const cleaned = leaf.replace(/[^\w.\- ()]/g, '_').replace(/^\.+/, '');
  return (cleaned || 'download').slice(0, 200);
}

export type DownloadOptions = {
  policy: DownloadPolicy;
  destination: string;
  trace?: (event: string, detail: string) => void;
  newId?: () => string;
};

// Completed downloads are saved under the agent's downloads folder; over-size files are unlinked.
// Mid-transfer stall timing needs live byte progress from the browser, so it is checked by the policy
// (download-policy.ts) and not enforced here while a transfer is in flight.
export type DownloadSource = {
  on(event: 'download', listener: (download: DownloadLike) => void): unknown;
};

export function attachDownloads(page: DownloadSource, options: DownloadOptions) {
  page.on('download', (download: DownloadLike) => {
    void handleDownload(download, options);
  });
}

export async function handleDownload(download: DownloadLike, options: DownloadOptions) {
  const trace = options.trace ?? (() => undefined);
  const id = options.newId?.() ?? randomUUID();
  if (options.policy.begin(id) === 'refused') {
    await download.cancel().catch(() => undefined);
    trace('browser.download-refused', 'concurrent download limit reached');
    return;
  }
  try {
    const temp = await download.path();
    const size = statSync(temp).size;
    if (options.policy.progress(id, size) === 'too-large') {
      unlinkSync(temp);
      trace('browser.download-aborted', DOWNLOAD_ABORT_NOTICE);
      return;
    }
    mkdirSync(options.destination, { recursive: true, mode: 0o700 });
    let target = join(options.destination, safeDownloadName(download.suggestedFilename()));
    for (let n = 1; existsSync(target); n++)
      target = join(options.destination, `${n}-${safeDownloadName(download.suggestedFilename())}`);
    await download.saveAs(target);
    trace('browser.download-saved', basename(target));
  } catch {
    trace('browser.download-failed', 'transfer failed');
  } finally {
    options.policy.finish(id);
  }
}
