// Spec file 01, section 6.1 row 7: loopback listener for the routine calendar feed.
// Decisions: ephemeral 127.0.0.1 port (pinning not built); path is /<secret>.ics; feed horizon 44 days (file 04).
import { createServer, type Server } from 'node:http';
import { handleCalendarFeed, type FeedRoutine } from './calendar-feed';

export const CALENDAR_FEED_HORIZON_MS = 44 * 86400000;

export async function startCalendarFeedServer(options: {
  secret: string;
  routines: () => FeedRoutine[];
  now?: () => number;
}): Promise<{ port: number; close: () => Promise<void> }> {
  const now = options.now ?? (() => Date.now());
  const server: Server = createServer((req, res) => {
    const port = (server.address() as { port: number }).port;
    const path = (req.url ?? '').split('?')[0];
    const match = /^\/([^/]+)\.ics$/.exec(path);
    const at = now();
    const result = handleCalendarFeed({
      method: req.method ?? 'GET',
      host: req.headers.host ?? '',
      allowedHosts: [`127.0.0.1:${port}`, `localhost:${port}`],
      origin: req.headers.origin,
      pathSecret: match ? match[1] : '',
      expectedSecret: options.secret,
      routines: options.routines().filter((r) => r.start <= at + CALENDAR_FEED_HORIZON_MS),
      now: at,
    });
    res.writeHead(result.status, result.contentType ? { 'content-type': result.contentType } : {});
    res.end(result.body ?? '');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const port = (server.address() as { port: number }).port;
  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
