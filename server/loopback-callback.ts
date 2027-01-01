import { createServer, type Server } from 'node:http';
import { timingSafeEqual } from 'node:crypto';

// Spec file 00, row 233: a temporary receiver for browser login and approval callbacks. It binds to the
// loopback address only, accepts one callback whose state matches, and closes.

export type LoopbackResult = { code: string };

export async function startLoopbackReceiver(options: { expectedState: string; timeoutMs: number }) {
  let resolveResult!: (value: LoopbackResult) => void;
  let rejectResult!: (error: Error) => void;
  const result = new Promise<LoopbackResult>((resolve, reject) => {
    resolveResult = resolve;
    rejectResult = reject;
  });
  let done = false;
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (done || url.pathname !== '/callback') {
      res.writeHead(done ? 410 : 404, { 'Content-Type': 'text/plain' });
      res.end('Not available');
      return;
    }
    const state = url.searchParams.get('state') || '';
    const code = url.searchParams.get('code') || '';
    const a = Buffer.from(state),
      b = Buffer.from(options.expectedState);
    const matches = a.length === b.length && timingSafeEqual(a, b);
    if (!matches || !code) {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid callback');
      return;
    }
    done = true;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<p>You can close this window and return to the app.</p>');
    clearTimeout(timer);
    resolveResult({ code });
    setTimeout(() => server.close(), 50).unref();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const timer = setTimeout(() => {
    if (done) return;
    done = true;
    rejectResult(new Error('Sign-in timed out'));
    server.close();
  }, options.timeoutMs);
  timer.unref();
  return { url: `http://127.0.0.1:${port}/callback`, result, close: () => server.close() };
}
