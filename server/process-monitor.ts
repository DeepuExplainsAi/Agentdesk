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
