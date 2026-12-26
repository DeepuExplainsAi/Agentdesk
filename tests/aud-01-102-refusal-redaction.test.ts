import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mcpExchange } from '../server/mcp-client';

// Spec file 01 row 102 (AUD-01-102), redaction clause. Proof: the client's refusal error is a fixed message, so a
// credential the MCP server puts in its own error text never reaches the error the client throws.
it('a refusal whose text carries a credential is thrown as a fixed message without that credential', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcp-refusal-'));
  try {
    const server = {
      id: 'refuser',
      name: 'Refuser',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-secret-refusal.mjs')],
      enabled: true,
    };
    const error = await mcpExchange(server, 'tools/list', {}, dir, 5000).then(
      () => undefined,
      (e: Error) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect(error!.message).toBe('MCP server refused the request');
    expect(error!.message).not.toContain('sk-LIVE-SECRET-991');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
