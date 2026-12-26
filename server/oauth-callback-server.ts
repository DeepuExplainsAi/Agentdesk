// Spec file 01 row 12 (AUD-01-071-A): MCP OAuth redirect callback server. Loopback only; port 28417 preferred, else an
// ephemeral loopback port. Accepts a loopback Host, checks the OAuth state, caps the request head at 16 KiB (Node's maxHeaderSize, 431 beyond it).
import { createServer, type Server } from 'node:http';

export const OAUTH_CALLBACK_PORT = 28417;
export const OAUTH_FORM_CAP_BYTES = 16 * 1024;

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);

export async function startOAuthCallback(options: { expectedState: string }): Promise<{
  port: number;
  waitForCode: () => Promise<{ code: string }>;
  close: () => Promise<void>;
}> {
  let resolveCode!: (value: { code: string }) => void;
  const codePromise = new Promise<{ code: string }>((resolve) => (resolveCode = resolve));
  let done = false;
  const server: Server = createServer({ maxHeaderSize: OAUTH_FORM_CAP_BYTES }, (req, res) => {
    const hostName = (req.headers.host ?? '').split(':')[0];
    if (!LOOPBACK_HOSTS.has(hostName)) return void res.writeHead(403).end();
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname !== '/callback') return void res.writeHead(404).end();
    if (url.searchParams.get('state') !== options.expectedState || !url.searchParams.get('code'))
      return void res.writeHead(400).end();
    res
      .writeHead(200, { 'content-type': 'text/plain' })
      .end('Sign-in received. You can close this window.');
    if (!done) {
      done = true;
      resolveCode({ code: url.searchParams.get('code') as string });
    }
  });
  const listen = (port: number) =>
    new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, '127.0.0.1', () => {
        server.removeListener('error', reject);
        resolve();
      });
    });
  try {
    await listen(OAUTH_CALLBACK_PORT);
  } catch {
    await listen(0);
  }
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    waitForCode: () => codePromise,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
