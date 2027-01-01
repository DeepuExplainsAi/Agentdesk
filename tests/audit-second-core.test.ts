import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { customProviderFetch } from '../server/network-policy';

// A temporary Core in the same process must not take over the live Core's audit records.
it("a second Core in the same process cannot redirect the first one's network records", async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dirA = mkdtempSync(join(tmpdir(), 'audit-live-'));
  const dirB = mkdtempSync(join(tmpdir(), 'audit-temp-'));
  const server = createServer((_req, res) => res.end('ok'));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/x`;
  const first = new Core(new Store(dirA));
  const temporary = new Core(new Store(dirB));
  try {
    await customProviderFetch(url, { method: 'GET' });
    const count = () =>
      (
        first.store.db
          .prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action='network.request'")
          .get() as { n: number }
      ).n;
    expect(count()).toBe(1);
    temporary.store.close();
    await customProviderFetch(url, { method: 'GET' });
    expect(count()).toBe(2);
  } finally {
    first.store.close();
    await new Promise<void>((r) => server.close(() => r()));
    vi.unstubAllEnvs();
    rmSync(dirA, { recursive: true, force: true });
    rmSync(dirB, { recursive: true, force: true });
  }
});
