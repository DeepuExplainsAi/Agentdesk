import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerMcp } from '../server/mcp-client';

let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mcp-restart-'));
  core = new Core(new Store(dir));
  registerMcp(core);
});
afterEach(() => {
  vi.restoreAllMocks();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

// Item 4 (batch 24o): the server stops during an approved call; the app restarts it once, retries the
// same call, and the approval keeps one plain trace line that says so.
it('restarts a stopped MCP server once, retries the call, and records one trace line', async () => {
  const marker = join(dir, 'stopped-once');
  const server = await core.execute('mcp.save', {
    name: 'Flaky',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs'), `--exit-once=${marker}`],
    enabled: true,
  });
  const request = await core.execute('mcp.request', {
    id: server.id,
    tool: 'echo',
    args: { message: 'hi' },
  });
  const result: any = await core.execute('mcp.decide', { id: request.id, approved: true });
  expect(JSON.stringify(result)).toContain('hi');
  const row = core.require<any>('mcpApprovals', request.id);
  expect(row.status).toBe('done');
  expect(row.trace).toBe(
    'The server stopped during the call. AgentDesk restarted it and retried once.',
  );
});
