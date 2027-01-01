import { it, expect } from 'vitest';
import { request } from 'node:http';
import { startCalendarFeedServer } from '../server/calendar-feed-server';

const DAY = 86400000;

function get(port: number, path: string, headers: Record<string, string> = {}, method = 'GET') {
  return new Promise<{ status: number; type?: string; body: string }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, type: res.headers['content-type'], body }));
    });
    req.on('error', reject);
    req.end();
  });
}

// Spec file 01, section 6.1 row 7: loopback listener serving the iCalendar feed. Horizon 44 days from file 04.
it('serves the feed on loopback at the secret path and filters to the 44-day horizon', async () => {
  const now = Date.now();
  const server = await startCalendarFeedServer({
    secret: 'S'.repeat(43),
    routines: () => [
      { id: 'near', title: 'Near routine', start: now + DAY, durationMs: 0 },
      { id: 'far', title: 'Far routine', start: now + 45 * DAY, durationMs: 0 },
    ],
  });
  try {
    const ok = await get(server.port, `/${'S'.repeat(43)}.ics`);
    expect(ok.status).toBe(200);
    expect(ok.type).toBe('text/calendar; charset=utf-8');
    expect(ok.body).toContain('SUMMARY:Near routine');
    expect(ok.body).not.toContain('Far routine');
  } finally {
    await server.close();
  }
});

it('refuses a wrong secret, a non-GET method, an Origin header and a foreign Host', async () => {
  const secret = 'T'.repeat(43);
  const server = await startCalendarFeedServer({ secret, routines: () => [] });
  try {
    expect((await get(server.port, `/${'X'.repeat(43)}.ics`)).status).toBe(404);
    expect((await get(server.port, `/${secret}.ics`, {}, 'POST')).status).toBe(405);
    expect((await get(server.port, `/${secret}.ics`, { Origin: 'http://evil.example' })).status).toBe(403);
    expect((await get(server.port, `/${secret}.ics`, { Host: 'evil.example' })).status).toBe(421);
  } finally {
    await server.close();
  }
});
