// Spec file 00 row 229 (AUD-00-229): authenticated local automation server. Scripts and subagents POST
// /v1/invoke with {tool, args} and a bearer token. The token is compared in constant time. Tools run through the
// injected invoke. An unknown tool (error code NOT_FOUND) answers 404. Binds 127.0.0.1 on an ephemeral port.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';

export type AutomationOptions = {
  token: string;
  invoke: (tool: string, args: unknown) => Promise<unknown>;
};

const MAX_BODY = 1024 * 1024;

function authorised(req: IncomingMessage, token: string): boolean {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ') || token.length === 0) return false;
  const presented = Buffer.from(header.slice('Bearer '.length));
  const expected = Buffer.from(token);
  return presented.length === expected.length && timingSafeEqual(presented, expected);
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

export async function startAutomationServer(
  options: AutomationOptions,
): Promise<{ port: number; close: () => Promise<void> }> {
  const server = createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/v1/invoke') return send(res, 404);
    if (!authorised(req, options.token)) return send(res, 401);
    let body = '';
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        send(res, 413);
        req.destroy();
        return;
      }
      body += chunk.toString('utf8');
    });
    req.on('end', () => {
      let parsed: { tool?: unknown; args?: unknown };
      try {
        parsed = JSON.parse(body);
      } catch {
        return send(res, 400);
      }
      if (typeof parsed.tool !== 'string') return send(res, 400);
      options
        .invoke(parsed.tool, parsed.args ?? {})
        .then((result) => send(res, 200, result))
        .catch((error: { code?: string }) => send(res, error?.code === 'NOT_FOUND' ? 404 : 500, { error: 'failed' }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Automation server did not bind a TCP port');
  return {
    port: address.port,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}
