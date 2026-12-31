// Spec file 01 row 10 (AUD-01-069-A): the safe-mode recovery server. Read-only diagnostics: GET returns the
// diagnostics; any other method is refused with 405 and runs nothing. If the configured port is busy, the server
// falls back to an ephemeral port (this build's choice). Admin recovery controls are not built here.
import { createServer, type Server } from 'node:http';

export async function startSafeModeServer(opts: {
  host: string;
  port: number;
  diagnostics: () => unknown;
}): Promise<{ port: number; close(): Promise<void> }> {
  const server: Server = createServer((req, res) => {
    if (req.method !== 'GET') {
      res.writeHead(405, { Allow: 'GET' });
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(opts.diagnostics()));
  });
  const listen = (port: number) =>
    new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => reject(err);
      server.once('error', onError);
      server.listen(port, opts.host, () => {
        server.off('error', onError);
        resolve();
      });
    });
  try {
    await listen(opts.port);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE' || opts.port === 0) throw err;
    await listen(0);
  }
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : opts.port;
  return {
    port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
