// Spec file 01, section 6.1 row 11: MCP bridge keepalive and detach timings. Pure.
export const MCP_PROGRESS_KEEPALIVE_MS = 20000;
export const MCP_DETACH_MS = 45000;
export const MCP_HTTP_KEEPALIVE_MS = 95000;

export function keepaliveDue(lastSentAt: number, now: number): boolean {
  return now - lastSentAt >= MCP_PROGRESS_KEEPALIVE_MS;
}

export function detached(lastClientAt: number, now: number): boolean {
  return now - lastClientAt > MCP_DETACH_MS;
}
