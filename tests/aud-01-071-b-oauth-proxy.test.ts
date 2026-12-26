import { it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, request as httpRequest, type Server } from 'node:http';
import { startOAuthProxy } from '../server/oauth-proxy';
import { OAUTH_PROXY_BODY_LIMIT } from '../server/oauth-proxy-limits';

// Spec file 01 row 12: the MCP OAuth proxy is a 127.0.0.1 listener with a per-route Bearer, a 4 MiB body cap (413),
// a 300 s POST timeout (504), and at most 3 followed redirects (502).
const TOKEN = 'route-token-123';
let upstream: Server;
let base = '';
const hits: string[] = [];

beforeAll(async () => {
  upstream = createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    if (req.url === '/hang') return; // never answers
    if (req.url?.startsWith('/r')) {
      const n = Number(req.url.slice(2));
      res.writeHead(302, { location: `/r${n + 1}` }).end();
      return;
    }
    if (req.url === '/hop1') return void res.writeHead(302, { location: '/hop2' }).end();
    if (req.url === '/hop2') return void res.writeHead(302, { location: '/hop3' }).end();
    if (req.url === '/hop3') return void res.writeHead(302, { location: '/done' }).end();
    if (req.url === '/four') return void res.writeHead(302, { location: '/r0' }).end();
    res.writeHead(200, { 'content-type': 'text/plain' }).end(`upstream:${req.method}:${req.url}`);
  });
  await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', () => resolve()));
  const addr = upstream.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;
});
afterAll(() => upstream.close());

function call(
  port: number,
  path: string,
  opts: {
    method?: string;
    auth?: string | null;
    body?: Buffer;
    headers?: Record<string, string>;
  } = {},
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = { ...(opts.headers ?? {}) };
    if (opts.auth !== null) headers.authorization = opts.auth ?? `Bearer ${TOKEN}`;
    const req = httpRequest(
      { host: '127.0.0.1', port, path, method: opts.method ?? 'GET', headers, agent: false },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
      },
    );
    req.on('error', reject);
    req.end(opts.body);
  });
}

it('forwards an authorized GET to the upstream and returns its response', async () => {
  const proxy = await startOAuthProxy({ upstream: base, bearer: TOKEN });
  try {
    const res = await call(proxy.port, '/mcp/tools');
    expect(res.status).toBe(200);
    expect(res.body).toBe('upstream:GET:/mcp/tools');
  } finally {
    await proxy.close();
  }
});

it('refuses a request without the route Bearer with 401 and does not reach the upstream', async () => {
  const proxy = await startOAuthProxy({ upstream: base, bearer: TOKEN });
  try {
    const before = hits.length;
    expect((await call(proxy.port, '/x', { auth: null })).status).toBe(401);
    expect((await call(proxy.port, '/x', { auth: 'Bearer wrong' })).status).toBe(401);
    expect(hits.length).toBe(before);
  } finally {
    await proxy.close();
  }
});

it('refuses a body over 4 MiB with 413 by its declared length, before reading it', async () => {
  const proxy = await startOAuthProxy({ upstream: base, bearer: TOKEN });
  try {
    const res = await new Promise<number>((resolve, reject) => {
      const req = httpRequest(
        {
          host: '127.0.0.1',
          port: proxy.port,
          path: '/big',
          method: 'POST',
          agent: false,
          headers: {
            authorization: `Bearer ${TOKEN}`,
            'content-length': String(OAUTH_PROXY_BODY_LIMIT + 1),
          },
        },
        (r) => {
          resolve(r.statusCode ?? 0);
          req.destroy();
        },
      );
      req.on('error', (e) => {
        if (!String(e).includes('socket hang up') && !String(e).includes('aborted')) reject(e);
      });
      req.end();
    });
    expect(res).toBe(413);
  } finally {
    await proxy.close();
  }
});

it('answers a POST that the upstream never completes with 504 after the POST timeout', async () => {
  const proxy = await startOAuthProxy({ upstream: base, bearer: TOKEN, postTimeoutMs: 200 });
  try {
    const res = await call(proxy.port, '/hang', { method: 'POST', body: Buffer.from('{}') });
    expect(res.status).toBe(504);
  } finally {
    await proxy.close();
  }
});

it('follows up to 3 redirects and returns the final response', async () => {
  const proxy = await startOAuthProxy({ upstream: base, bearer: TOKEN });
  try {
    const res = await call(proxy.port, '/hop1');
    expect(res.status).toBe(200);
    expect(res.body).toBe('upstream:GET:/done');
  } finally {
    await proxy.close();
  }
});

it('refuses a fourth redirect with 502', async () => {
  const proxy = await startOAuthProxy({ upstream: base, bearer: TOKEN });
  try {
    expect((await call(proxy.port, '/four')).status).toBe(502);
  } finally {
    await proxy.close();
  }
});
