import { it, expect, afterEach } from 'vitest';
import { request } from 'node:http';
import { startCalendarFeedListener } from '../server/calendar-feed-listener';

// Spec file 00 row 230 (AUD-00-230): a local loopback HTTP server generates the iCalendar feed. It binds 127.0.0.1 only,
// serves GET /<secret>/routines.ics, and answers other paths, methods, hosts and origins with the guard's refusals.
let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});

function call(port: number, opts: { method?: string; path: string; host?: string; origin?: string }) {
  return new Promise<{ status: number; type?: string; body: string }>((resolve, reject) => {
    const headers: Record<string, string> = { host: opts.host ?? `127.0.0.1:${port}` };
    if (opts.origin) headers.origin = opts.origin;
    const req = request(
      { host: '127.0.0.1', port, path: opts.path, method: opts.method ?? 'GET', headers },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, type: res.headers['content-type'], body }));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

it('serves the calendar on the loopback address with the secret path', async () => {
  const feed = await startCalendarFeedListener({
    secret: 'abc123',
    routines: () => [{ id: 'r1', title: 'Standup', start: Date.UTC(2026, 11, 4, 9), durationMs: 900000 }],
    now: () => Date.UTC(2026, 11, 3),
  });
  close = feed.close;
  expect(feed.address).toBe('127.0.0.1');
  const ok = await call(feed.port, { path: '/abc123/routines.ics' });
  expect(ok.status).toBe(200);
  expect(ok.type).toMatch(/text\/calendar/);
  expect(ok.body).toContain('BEGIN:VCALENDAR');
  expect(ok.body).toContain('Standup');
});

it('refuses a wrong secret, a write method, a foreign host and a page origin', async () => {
  const feed = await startCalendarFeedListener({ secret: 'abc123', routines: () => [], now: () => 0 });
  close = feed.close;
  expect((await call(feed.port, { path: '/nope/routines.ics' })).status).toBe(404);
  expect((await call(feed.port, { path: '/abc123/routines.ics', method: 'POST' })).status).toBe(405);
  expect((await call(feed.port, { path: '/abc123/routines.ics', host: 'evil.example' })).status).toBe(421);
  expect((await call(feed.port, { path: '/abc123/routines.ics', origin: 'https://page.example' })).status).toBe(403);
});
