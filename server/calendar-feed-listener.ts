// Spec file 00 row 230 (AUD-00-230): loopback-only listener for the private routine calendar feed.
// It binds 127.0.0.1 on an ephemeral port. The first path segment is the secret; the handler is calendar-feed.ts.
import { createServer, type Server } from 'node:http';
import { handleCalendarFeed, type FeedRoutine } from './calendar-feed';

export async function startCalendarFeedListener(options: {
  secret: string;
  routines: () => FeedRoutine[];
  now: () => number;
}): Promise<{ address: string; port: number; close: () => Promise<void> }> {
  let allowed: string[] = [];
  const server: Server = createServer((req, res) => {
    const segments = (req.url ?? '/').split('?')[0].split('/');
    const result = handleCalendarFeed({
      method: req.method ?? 'GET',
      host: req.headers.host ?? '',
      allowedHosts: allowed,
      origin: req.headers.origin,
      pathSecret: segments[1] ?? '',
      expectedSecret: options.secret,
      routines: options.routines(),
      now: options.now(),
    });
    res.writeHead(result.status, result.contentType ? { 'content-type': result.contentType } : {});
    res.end(result.body ?? '');
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Calendar feed did not bind a TCP port');
  allowed = [`127.0.0.1:${addr.port}`, `localhost:${addr.port}`];
  return {
    address: addr.address,
    port: addr.port,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}
