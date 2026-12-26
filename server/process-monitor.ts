// Spec file 01, section 8.9: the resource monitor as the server runs it. Samples go to the data folder.
import { join } from 'node:path';
import { startLiveMonitor } from './resource-monitor';

export const RESOURCE_LOG_NAME = 'resource-samples.log';

export function startProcessMonitor(
  dataDir: string,
  queues: () => Record<string, number>,
  options: { sampleMs?: number; summaryMs?: number } = {},
): () => void {
  return startLiveMonitor({ dataDir, logPath: join(dataDir, RESOURCE_LOG_NAME), queues, ...options });
}

/** Live queue counts for the resource monitor (AUD-01-001). Pure: the caller reads the live state. */
export function queueCounts(input: {
  activeRuns: number;
  deliveries: Array<{ status: string }>;
  attentionEntries: number;
}): Record<string, number> {
  let queuedDeliveries = 0;
  let runningDeliveries = 0;
  for (const d of input.deliveries) {
    if (d.status === 'queued') queuedDeliveries += 1;
    else if (d.status === 'running') runningDeliveries += 1;
  }
  return {
    activeRuns: input.activeRuns,
    queuedDeliveries,
    runningDeliveries,
    attentionEntries: input.attentionEntries,
  };
}
