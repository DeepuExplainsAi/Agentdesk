import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runIntegrityWorker } from '../server/integrity-worker';

// Spec file 01 row 1 (AUD-01-004), slice F: the startup integrity worker reads on a dedicated read-only connection
// with a 5,000 ms busy timeout. The worker reports the timeout it ran with.
it('the integrity worker connection runs with a 5,000 ms busy timeout', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-busy-'));
  try {
    const path = join(dir, 'agentdesk.db');
    const db = new DatabaseSync(path);
    db.exec('CREATE TABLE t (v INTEGER); INSERT INTO t VALUES (1);');
    db.close();
    const result = await runIntegrityWorker(path);
    expect(result.status).toBe('ok');
    expect(result.busyTimeoutMs).toBe(5000);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
