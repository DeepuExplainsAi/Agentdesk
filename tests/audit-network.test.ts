import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { bindAuditStore } from '../server/audit';
import { customProviderFetch } from '../server/network-policy';

// One record per outbound request: host and method only. Headers and bodies never reach the log.
let core: Core, dir: string, server: Server | undefined;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'audit-network-'));
  core = new Core(new Store(dir));
  bindAuditStore(core.store.db);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const rows = () =>
  core.store.db
    .prepare(
      "SELECT action, target, decision, surface, args FROM audit_log WHERE action='network.request'",
    )
    .all() as { action: string; target: string; decision: string; surface: string; args: string }[];

it('records a refused plain-HTTP request with the host only and no header value', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '');
  await expect(
    customProviderFetch('http://example.test/v1/models', {
      method: 'GET',
      headers: { Authorization: 'Bearer sk-abc123secret' },
    }),
  ).rejects.toThrow('Custom providers require HTTPS');
  const [row] = rows();
  expect(row).toMatchObject({
    target: 'example.test',
    decision: 'denied',
    surface: 'network',
  });
  expect(JSON.stringify(rows())).not.toContain('sk-abc123secret');
  expect(JSON.stringify(rows())).not.toContain('Authorization');
});

it('records an allowed request to a host-approved local endpoint', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  server = createServer((_req, res) => res.end('ok'));
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', () => resolve()));
  const port = (server!.address() as { port: number }).port;
  const response = await customProviderFetch(`http://127.0.0.1:${port}/v1/models`, {
    method: 'GET',
  });
  expect(await response.text()).toBe('ok');
  expect(rows()).toEqual([
    expect.objectContaining({
      target: `127.0.0.1:${port}`,
      decision: 'allowed',
      surface: 'network',
      args: JSON.stringify({ method: 'GET' }),
    }),
  ]);
});
