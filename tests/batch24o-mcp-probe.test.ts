import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerMcp } from '../server/mcp-client';

let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mcp-probe-'));
  core = new Core(new Store(dir));
  registerMcp(core);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

// Item 1 (batch 24o): a server can be tested before it is added, and the test lists each tool name.
it('lists the tool names a server reports before it is saved', async () => {
  const result: any = await core.execute('mcp.probe', {
    executable: process.execPath,
    args: [resolve('tests/fixtures/mcp-server.mjs')],
  });
  expect(result.tools.map((t: any) => t.name)).toEqual(['echo']);
  expect(core.store.all('mcpServers')).toHaveLength(0);
});
