import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mcpExchange } from '../server/mcp-client';

// Spec file 01 row 102 (AUD-01-102): a stdio MCP child gets a graceful SIGTERM first; SIGKILL only after the window.
it('a timed-out stdio MCP exchange asks the child to stop with SIGTERM before any kill', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-graceful-'));
  const marker = join(dir, 'signal.txt');
  try {
    const server = {
      id: 'graceful',
      name: 'Graceful',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-graceful-stop.mjs'), marker],
      enabled: true,
    };
    await expect(mcpExchange(server, 'tools/list', {}, dir, 200)).rejects.toThrow('timed out');
    await new Promise((r) => setTimeout(r, 500));
    expect(existsSync(marker) ? readFileSync(marker, 'utf8') : '').toBe('SIGTERM');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
