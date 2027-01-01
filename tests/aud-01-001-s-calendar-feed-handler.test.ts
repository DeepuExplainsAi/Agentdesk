import { it, expect } from 'vitest';
import { handleCalendarFeed } from '../server/calendar-feed';

// Spec file 01, section 6.1 row 7: the feed server is loopback only, forbids an Origin header, compares the URL path
// secret in constant time, and answers GET with the iCalendar body. A wrong secret gets 404 (it does not reveal the
// feed exists). Non-GET is 405.
const secret = 'S'.repeat(43);
const routines = [{ id: 'r1', title: 'Standup', start: Date.UTC(2026, 11, 4, 9, 0), durationMs: 900000 }];
const base = {
  method: 'GET',
  host: '127.0.0.1:4200',
  allowedHosts: ['127.0.0.1:4200'],
  origin: undefined as string | undefined,
  pathSecret: secret,
  expectedSecret: secret,
  routines,
  now: Date.UTC(2026, 11, 3, 0, 0),
};

it('serves the iCalendar body for the right secret', () => {
  const r = handleCalendarFeed(base);
  expect(r.status).toBe(200);
  expect(r.contentType).toBe('text/calendar; charset=utf-8');
  expect(r.body).toContain('SUMMARY:Standup');
});

it('answers a wrong secret with 404', () => {
  expect(handleCalendarFeed({ ...base, pathSecret: 'X'.repeat(43) }).status).toBe(404);
});

it('refuses any Origin header with 403', () => {
  expect(handleCalendarFeed({ ...base, origin: 'http://127.0.0.1:4200' }).status).toBe(403);
});

it('refuses a foreign Host header with 421', () => {
  expect(handleCalendarFeed({ ...base, host: 'evil.test' }).status).toBe(421);
});

it('answers a non-GET method with 405', () => {
  expect(handleCalendarFeed({ ...base, method: 'POST' }).status).toBe(405);
});
