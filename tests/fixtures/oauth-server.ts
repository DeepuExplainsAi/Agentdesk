import { createServer } from 'node:http';
/** Disposable issuer for UI navigation/token tests, never an external account. */
export async function oauthFixture() {
  const server = createServer((req, res) => {
    if (req.method === 'GET') {
      res.setHeader('Content-Type', 'text/plain');
      res.end('Local authorization fixture. No real account was connected.');
      return;
    }
    let bytes = 0;
    req.on('data', (b) => {
      bytes += b.length;
      if (bytes > 64000) req.destroy();
    });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ access_token: 'disposable-fixture-token', expires_in: 300 }));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return {
    base: `http://127.0.0.1:${(server.address() as any).port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
    },
  };
}
