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
