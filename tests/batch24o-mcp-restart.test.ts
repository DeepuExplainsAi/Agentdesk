import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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

// Item 4 (batch 24o), revised by the Batch 25 review: a server that stops after the call was sent is NOT
// restarted and retried, because the tool may already have run. The approval fails and the call runs once.
it('a server stopped after the call was sent is not retried: the call runs once and the approval fails', async () => {
  const countFile = join(dir, 'calls.txt');
  const server = await core.execute('mcp.save', {
    name: 'Flaky',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs'), `--count-calls=${countFile}`],
    enabled: true,
  });
  const request = await core.execute('mcp.request', {
    id: server.id,
    tool: 'echo',
    args: { message: 'hi' },
  });
  await expect(core.execute('mcp.decide', { id: request.id, approved: true })).rejects.toThrow();
  const row = core.require<any>('mcpApprovals', request.id);
  expect(row.status).toBe('failed');
  expect(readFileSync(countFile, 'utf8').trim().split('\n')).toHaveLength(1);
});

// Batch 25 review: a stop before anything is dispatched (during initialize) is still restarted once.
it('a server stopped before the call was dispatched is restarted once and the call succeeds', async () => {
  const marker = join(dir, 'init-stopped');
  const server = await core.execute('mcp.save', {
    name: 'Flaky init',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs'), `--exit-init-once=${marker}`],
    enabled: true,
  });
  const request = await core.execute('mcp.request', {
    id: server.id,
    tool: 'echo',
    args: { message: 'hi' },
  });
  const result: any = await core.execute('mcp.decide', { id: request.id, approved: true });
  expect(JSON.stringify(result)).toContain('hi');
  expect(core.require<any>('mcpApprovals', request.id).status).toBe('done');
});
