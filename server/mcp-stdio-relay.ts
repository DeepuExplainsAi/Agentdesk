// Spec file 01 row 102 (AUD-01-102): a local stdio MCP binary wrapped in a persistent Streamable HTTP relay.
// One child process serves every request on a loopback endpoint. Responses are matched to requests by JSON-RPC id,
// output is redacted of secret values, and stop uses the 2-second graceful window from mcp-gateway.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { MCP_STDIO_SHUTDOWN_MS, redactSecretText, stopStdioChild } from './mcp-gateway';

/** Same 4 MiB request body cap as the MCP OAuth proxy (AUD-01-001-AE). */
export const MCP_RELAY_BODY_LIMIT = 4 * 1024 * 1024;

export type StdioRelay = { url: string; stop: () => Promise<'graceful' | 'killed'> };

type Waiter = (line: string | null) => void;

export async function startStdioRelay(opts: {
  executable: string;
  args: string[];
  secrets?: string[];
}): Promise<StdioRelay> {
  const child: ChildProcessWithoutNullStreams = spawn(opts.executable, opts.args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const secrets = opts.secrets ?? [];
  const waiters = new Map<string, Waiter>();
  let exited = false;
  let buffer = '';

  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    buffer += chunk;
    let nl = buffer.indexOf('\n');
    while (nl >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      nl = buffer.indexOf('\n');
      if (!line) continue;
      let msg: { id?: unknown };
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (msg.id === undefined || msg.id === null) continue;
      const key = JSON.stringify(msg.id);
      const waiter = waiters.get(key);
      if (waiter) {
        waiters.delete(key);
        waiter(line);
      }
    }
  });
  child.stdin.on('error', () => undefined);
  child.stderr.resume();
  const closeAll = () => {
    exited = true;
    for (const waiter of waiters.values()) waiter(null);
    waiters.clear();
  };
  child.on('exit', closeAll);
  child.on('error', closeAll);

  const respondWith = (res: ServerResponse, status: number, body?: string) => {
    if (body === undefined) res.writeHead(status).end();
    else res.writeHead(status, { 'content-type': 'application/json' }).end(body);
  };

  const readBody = (req: IncomingMessage): Promise<string | null> =>
    new Promise((resolve) => {
      const chunks: Buffer[] = [];
      let size = 0;
      req.on('data', (c: Buffer) => {
        size += c.length;
        if (size > MCP_RELAY_BODY_LIMIT) {
          req.destroy();
          resolve(null);
          return;
        }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', () => resolve(null));
    });

  const handle = async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method !== 'POST' || req.url !== '/mcp') return respondWith(res, 405);
    const raw = await readBody(req);
    if (raw === null) return respondWith(res, 413);
    let msg: { id?: unknown; method?: unknown };
    try {
      msg = JSON.parse(raw);
    } catch {
      return respondWith(res, 400);
    }
    if (exited) return respondWith(res, 502);
    const isRequest = msg.method !== undefined && msg.id !== undefined && msg.id !== null;
    if (!isRequest) {
      child.stdin.write(raw + '\n');
      return respondWith(res, 202);
    }
    const key = JSON.stringify(msg.id);
    const answer = new Promise<string | null>((resolve) => waiters.set(key, resolve));
    child.stdin.write(raw + '\n');
    const line = await answer;
    if (line === null) return respondWith(res, 502);
    return respondWith(res, 200, redactSecretText(line, secrets));
  };

  const server = createServer((req, res) => {
    handle(req, res).catch(() => respondWith(res, 500));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  return {
    url: `http://127.0.0.1:${port}/mcp`,
    stop: async () => {
      server.close();
      server.closeAllConnections();
      if (exited) return 'graceful';
      return stopStdioChild(child, MCP_STDIO_SHUTDOWN_MS);
    },
  };
}
