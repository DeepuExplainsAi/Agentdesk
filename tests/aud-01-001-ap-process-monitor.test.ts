import { it, expect } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startProcessMonitor, RESOURCE_LOG_NAME } from '../server/process-monitor';

// Spec file 01, section 8.9: the resource monitor runs in the server process and writes its samples under the data folder.
// The test starts it with a short interval, checks the file, and stops it.
it('writes resource samples to the data folder while the server runs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-pm-'));
  try {
    expect(RESOURCE_LOG_NAME).toBe('resource-samples.log');
    const stop = startProcessMonitor(dir, () => ({ turns: 0 }), { sampleMs: 20 });
    await new Promise((r) => setTimeout(r, 120));
    stop();
    const file = join(dir, RESOURCE_LOG_NAME);
    expect(existsSync(file)).toBe(true);
    const first = JSON.parse(readFileSync(file, 'utf8').split('\n')[0]);
    expect(first).toMatchObject({ kind: 'sample', queues: { turns: 0 } });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
