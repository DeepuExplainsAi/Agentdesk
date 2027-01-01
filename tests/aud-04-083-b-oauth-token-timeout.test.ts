// AUD-04-083-B: the MCP OAuth token request uses the shared OAuth token timeout (10,000 ms) instead of a literal.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OAUTH_TIMINGS } from '../server/oauth-refresh';

const src = readFileSync(join(process.cwd(), 'server/mcp-oauth.ts'), 'utf8');

describe('MCP OAuth token timeout wiring', () => {
  it('uses the shared token timeout', () => {
    expect(OAUTH_TIMINGS.tokenTimeoutMs).toBe(10_000);
    expect(src).toMatch(/AbortSignal\.timeout\(OAUTH_TIMINGS\.tokenTimeoutMs\)/);
  });

  it('no longer carries the literal token timeout', () => {
    expect(src).not.toMatch(/AbortSignal\.timeout\(10000\)/);
  });

  it('imports the shared timings', () => {
    expect(src).toMatch(/from '\.\/oauth-refresh'/);
  });
});
