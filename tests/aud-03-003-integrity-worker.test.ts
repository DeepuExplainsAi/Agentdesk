import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { runIntegrityWorker, INTEGRITY_WORKER_TIMEOUT_MS } from '../server/integrity-worker';

// Spec file 03 row "Schema Evolution and Integrity Validation" (AUD-03-003), startup integrity check:
// a 20-row quick integrity check inside a dedicated worker thread with a 5,000 ms timeout.

it('the timeout constant is 5,000 ms', () => {
  expect(INTEGRITY_WORKER_TIMEOUT_MS).toBe(5000);
});

it('a healthy database passes the worker quick check', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-ok-'));
  const store = new Store(dir);
  store.close();
  try {
    const result = await runIntegrityWorker(join(dir, 'agentdesk.db'));
    expect(result).toEqual({ status: 'ok', detail: 'ok', busyTimeoutMs: 5000 }); // AUD-01-004-F: the 5,000 ms busy timeout is part of the result
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a file that is not a database is reported as failed, not as ok', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-bad-'));
  const path = join(dir, 'agentdesk.db');
  writeFileSync(path, 'this is not a sqlite database'.padEnd(8192, '-'));
  try {
    const result = await runIntegrityWorker(path);
    expect(result.status).toBe('failed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a check that does not finish within the timeout is reported as timeout', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-integrity-timeout-'));
  const store = new Store(dir);
  store.close();
  try {
    const result = await runIntegrityWorker(join(dir, 'agentdesk.db'), { timeoutMs: 1 });
    expect(result.status).toBe('timeout');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
