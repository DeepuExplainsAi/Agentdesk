/** Allow-list metadata only: never serialize errors, requests, URLs, prompts or credentials. */
export function logRecord(
  event: 'request' | 'shutdown' | 'ready',
  data: { status?: number; durationMs?: number; method?: string } = {},
) {
  return JSON.stringify({
    event,
    at: Date.now(),
    ...(Number.isFinite(data.status) ? { status: data.status } : {}),
    ...(Number.isFinite(data.durationMs)
      ? { durationMs: Math.max(0, Math.round(data.durationMs!)) }
      : {}),
    ...(['GET', 'POST', 'HEAD', 'OPTIONS'].includes(data.method || '')
      ? { method: data.method }
      : {}),
  });
}

const MCP_REASONS: Record<string, string> = {
  'MCP request timed out': 'timeout',
  'MCP process ended before responding': 'exit',
  'MCP executable could not start': 'start',
  'MCP input pipe closed': 'pipe',
  'MCP output limit exceeded': 'output',
  'Invalid MCP JSON-RPC output': 'protocol',
  'Invalid MCP protocol': 'protocol',
  'MCP server refused the request': 'refused',
  'MCP initialization failed': 'init',
  'Server shutting down': 'shutdown',
};

/** One line per failed MCP call. The reason is a fixed code from the public sentence; no paths, args or output. */
export function mcpFailureRecord(publicSentence: string) {
  return JSON.stringify({
    event: 'mcp.failure',
    at: Date.now(),
    reason: MCP_REASONS[publicSentence] ?? 'other',
  });
}
