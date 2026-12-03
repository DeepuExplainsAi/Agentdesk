import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
export async function invoke(command: string, input: unknown = {}) {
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
  const response = await fetch(new URL('/api/command', url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ command, input, requestId: randomUUID() }),
    signal: AbortSignal.timeout(130000),
    redirect: 'error',
  });
  const result = (await response.json()) as any;
  if (!response.ok) throw new Error(result.error || `Command failed: HTTP ${response.status}`);
  return result.result;
}
