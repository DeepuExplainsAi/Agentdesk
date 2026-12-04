import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
export async function httpCall(path: string, input: unknown = {}, method: 'GET' | 'POST' = 'POST') {
  if (
    !/^\/api\/(?:team\/(?:list|invite|update)|auth\/(?:setup|login|accept|logout|password|sessions|revoke-session|logout-everywhere)|session|schema|command)$/.test(
      path,
    )
  )
    throw new Error('Unsupported local API path');
  const url = new URL(process.env.AGENTDESK_API_URL || 'http://127.0.0.1:3001');
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
    throw new Error('CLI token authentication is restricted to loopback hosts');
  let token: string;
  try {
    token = readFileSync(
      join(resolve(process.env.AGENTDESK_DATA_DIR || '.agentdesk'), 'api-token'),
      'utf8',
    ).trim();
  } catch {
    throw new Error('Start AgentDesk first, or set AGENTDESK_DATA_DIR to its data directory.');
  }
  const response = await fetch(new URL(path, url), {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    ...(method === 'POST' ? { body: JSON.stringify(input) } : {}),
    signal: AbortSignal.timeout(130000),
    redirect: 'error',
  });
  const result = (await response.json()) as any;
  if (!response.ok) throw new Error(result.error || `Command failed: HTTP ${response.status}`);
  return result;
}

export async function invoke(command: string, input: unknown = {}) {
  if (command === 'local.http') {
    const value = input as any;
    return httpCall(value.path, value.input || {}, value.method || 'POST');
  }
  const result = await httpCall('/api/command', { command, input, requestId: randomUUID() });
  return result.result;
}
