import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerMcp } from '../server/mcp-client';

let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mcp-log-'));
  core = new Core(new Store(dir));
  registerMcp(core);
});
afterEach(() => {
  vi.restoreAllMocks();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

// Item 2 (batch 24o): a server that stops mid-call writes exactly one app log line and the on-screen sentence.
it('writes one failure line to the app log when a server stops mid-call', async () => {
  const server = await core.execute('mcp.save', {
    name: 'Stops',
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs'), '--exit-mid'],
    enabled: true,
  });
  const lines: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((line: unknown) => {
    lines.push(String(line));
  });
  await expect(core.execute('mcp.tools', { id: server.id })).rejects.toThrow(
    'MCP process ended before responding',
  );
  const failures = lines.map((l) => JSON.parse(l)).filter((r) => r.event === 'mcp.failure');
  expect(failures).toHaveLength(1);
  expect(failures[0].reason).toBe('exit');
  expect(JSON.stringify(failures[0])).not.toContain(resolve('tests/fixtures'));
});
