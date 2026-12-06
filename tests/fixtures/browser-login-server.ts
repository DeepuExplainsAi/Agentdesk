import { createServer } from 'node:http';
/** Disposable origin for browser approval UI audits; never uses an external account. */
export async function browserLoginFixture() {
  let pageLoads = 0;
  const server = createServer((request, response) => {
    if (request.url === '/') pageLoads++;
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(
      '<!doctype html><html lang="en"><title>Local login fixture</title><body><label>Username<input autocomplete="username"></label><label>Password<input type="password" autocomplete="current-password"></label><button onclick="document.querySelector(\'p\').textContent=\'Fixture submitted\'">Submit fixture</button><p></p><small>Local fixture page load ' +
        pageLoads +
        '</small></body></html>',
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return {
    get pageLoads() {
      return pageLoads;
    },
    base: `http://127.0.0.1:${(server.address() as any).port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
    },
  };
}
