// Spec file 01 row 12 (AUD-01-071-B): MCP OAuth proxy listener. 127.0.0.1 ephemeral port, one route Bearer checked in
// constant time, 4 MiB body cap (413), POST timeout (504), at most 3 followed redirects (502).
// Token injection and refresh are not built here (they need a live provider login).
import {
  createServer,
  request as httpRequest,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import {
  OAUTH_POST_TIMEOUT_MS,
  OAUTH_PROXY_BODY_LIMIT,
  proxyBodyOk,
  redirectAllowed,
} from './oauth-proxy-limits';

export type OAuthProxy = { port: number; close: () => Promise<void> };

function bearerOk(header: string | undefined, expected: string): boolean {
  const want = Buffer.from(`Bearer ${expected}`);
  const got = Buffer.from(header ?? '');
  return got.length === want.length && timingSafeEqual(got, want);
}

type Upstream = { status: number; location?: string; contentType?: string; body: Buffer };

function send(
  url: string,
  method: string,
  body: Buffer,
  timeoutMs: number | null,
): Promise<Upstream> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      url,
      {
        method,
        agent: false,
        headers: body.length ? { 'content-length': String(body.length) } : {},
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 502,
            location: res.headers.location,
            contentType: res.headers['content-type'],
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    if (timeoutMs !== null) {
      req.setTimeout(timeoutMs, () =>
        req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })),
      );
    }
    req.on('error', reject);
    req.end(body);
  });
}

async function forward(
  url: string,
  method: string,
  body: Buffer,
  timeoutMs: number | null,
): Promise<Upstream> {
  let current = url;
  let curMethod = method;
  let followed = 0;
  for (;;) {
    const res = await send(current, curMethod, body, timeoutMs);
    if (res.status < 300 || res.status > 399 || !res.location) return res;
    if (!redirectAllowed(followed)) return { status: 502, body: Buffer.from('Too many redirects') };
    followed += 1;
    current = new URL(res.location, current).toString();
    if (res.status === 301 || res.status === 302 || res.status === 303) curMethod = 'GET';
  }
}

export async function startOAuthProxy(options: {
  upstream: string;
  bearer: string;
  postTimeoutMs?: number;
  /** Loopback port to listen on; 0 or omitted takes an ephemeral port. */
  port?: number;
}): Promise<OAuthProxy> {
  const postTimeout = options.postTimeoutMs ?? OAUTH_POST_TIMEOUT_MS;
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (!bearerOk(req.headers.authorization, options.bearer)) return void res.writeHead(401).end();
    const declared = Number(req.headers['content-length'] ?? 0);
    if (!proxyBodyOk(declared)) {
      res.writeHead(413).end();
      req.destroy();
      return;
    }
    const chunks: Buffer[] = [];
    let total = 0;
    let aborted = false;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (!proxyBodyOk(total)) {
        aborted = true;
        res.writeHead(413).end();
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', async () => {
      if (aborted) return;
      const method = req.method ?? 'GET';
      const isPost = method === 'POST';
      try {
        const target = new URL(req.url ?? '/', options.upstream).toString();
        const up = await forward(
          target,
          method,
          Buffer.concat(chunks),
          isPost ? postTimeout : null,
        );
        res
          .writeHead(up.status, up.contentType ? { 'content-type': up.contentType } : {})
          .end(up.body);
      } catch (err) {
        const timedOut = (err as { code?: string }).code === 'ETIMEDOUT';
        res.writeHead(timedOut ? 504 : 502).end();
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
