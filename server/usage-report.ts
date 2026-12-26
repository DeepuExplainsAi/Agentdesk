import { Worker } from 'node:worker_threads';

export type UsageRow = { agentId: string; turns: number; tokens: number; cost: number };

/** Per-agent turns, tokens and cost for a time window, aggregated in a worker thread. */
export function aggregateUsage(path: string, window: { since: number; until: number }): Promise<UsageRow[]> {
  return aggregateUsageWithMeta(path, window).then((out) => out.report);
}

/** The same aggregation, also returning the busy timeout the worker connection ran with. */
export function aggregateUsageWithMeta(
  path: string,
  window: { since: number; until: number },
): Promise<{ report: UsageRow[]; busyTimeoutMs: number }> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./usage-report-worker.mjs', import.meta.url), {
      workerData: { path, since: window.since, until: window.until },
    });
    let settled = false;
    worker.once('message', (message: any) => {
      settled = true;
      if (message?.ok) resolve({ report: message.report as UsageRow[], busyTimeoutMs: Number(message.busyTimeoutMs ?? 0) });
      else reject(new Error('Usage report failed'));
    });
    worker.once('error', () => {
      settled = true;
      reject(new Error('Usage report failed'));
    });
    worker.once('exit', () => {
      if (!settled) reject(new Error('Usage report failed'));
    });
  });
}
