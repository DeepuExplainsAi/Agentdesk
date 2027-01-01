import { it, expect } from 'vitest';
import { MCP_PROGRESS_KEEPALIVE_MS, MCP_DETACH_MS, MCP_HTTP_KEEPALIVE_MS, keepaliveDue, detached } from '../server/mcp-timing';

// Spec file 01, section 6.1 row 11: the local MCP bridge sends a progress keepalive every 20 s, detaches after 45 s
// without a client, and keeps HTTP connections alive for 95 s.
it('uses the spec timings', () => {
  expect(MCP_PROGRESS_KEEPALIVE_MS).toBe(20000);
  expect(MCP_DETACH_MS).toBe(45000);
  expect(MCP_HTTP_KEEPALIVE_MS).toBe(95000);
});

it('a progress keepalive is due 20 s after the last one', () => {
  expect(keepaliveDue(0, 19999)).toBe(false);
  expect(keepaliveDue(0, 20000)).toBe(true);
});

it('detaches only after 45 s with no client activity', () => {
  expect(detached(0, 45000)).toBe(false);
  expect(detached(0, 45001)).toBe(true);
});
