import { it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startStdioRelay, type StdioRelay } from '../server/mcp-stdio-relay';

// Spec file 01, row 102: a local stdio MCP binary is wrapped in a persistent Streamable HTTP relay.
// The child is started once; each POST /mcp request is written to its stdin and answered with the matching response.
const SECRET = 'SECRET-VALUE-123';
let dir: string;
let script: string;
const relays: StdioRelay[] = [];

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-stdio-relay-'));
  script = join(dir, 'echo-mcp.mjs');
  writeFileSync(
    script,
    [
      "import { createInterface } from 'node:readline';",
      'const rl = createInterface({ input: process.stdin });',
      "rl.on('line', (line) => {",
      '  const m = JSON.parse(line);',
      '  if (m.id === undefined) return;',
      "  const text = 'token=" + SECRET + "';",
      "  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { method: m.method, text } }) + '\\n');",
      '});',
    ].join('\n'),
  );
});

afterAll(async () => {
  for (const relay of relays) await relay.stop();
  rmSync(dir, { recursive: true, force: true });
});

async function relayFor(secrets: string[] = []) {
  const relay = await startStdioRelay({ executable: process.execPath, args: [script], secrets });
  relays.push(relay);
  return relay;
}

const post = (url: string, body: unknown) =>
  fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

it('forwards a request to the child and returns its matching response as JSON', async () => {
  const relay = await relayFor();
  const res = await post(relay.url, { jsonrpc: '2.0', id: 7, method: 'tools/list' });
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toContain('application/json');
  const body: any = await res.json();
  expect(body.id).toBe(7);
  expect(body.result.method).toBe('tools/list');
});

it('acknowledges a notification with 202 and no body', async () => {
  const relay = await relayFor();
  const res = await post(relay.url, { jsonrpc: '2.0', method: 'notifications/initialized' });
  expect(res.status).toBe(202);
  expect(await res.text()).toBe('');
});

it('rejects methods other than POST with 405', async () => {
  const relay = await relayFor();
  const res = await fetch(relay.url);
  expect(res.status).toBe(405);
});

it('redacts secret values from the child output before it leaves the relay', async () => {
  const relay = await relayFor([SECRET]);
  const res = await post(relay.url, { jsonrpc: '2.0', id: 1, method: 'tools/call' });
  const text = await res.text();
  expect(text).not.toContain(SECRET);
  expect(text).toContain('[redacted]');
});

it('stops the child gracefully within the 2 second window and then closes the port', async () => {
  const relay = await relayFor();
  const started = Date.now();
  const outcome = await relay.stop();
  expect(outcome).toBe('graceful');
  expect(Date.now() - started).toBeLessThan(2000);
  await expect(post(relay.url, { jsonrpc: '2.0', id: 2, method: 'ping' })).rejects.toThrow();
});
