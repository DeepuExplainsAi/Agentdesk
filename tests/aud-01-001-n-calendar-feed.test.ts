import { it, expect } from 'vitest';
import { renderIcalendar, feedPathSecret } from '../server/calendar-feed';

// Spec file 01, section 6.1 row 7: a loopback HTTP server serves a standard iCalendar subscription feed of upcoming
// routines, with a 32-byte URL path secret. Feed format per RFC 5545: CRLF lines, text escaped, lines folded at
// 75 octets, UTC times. The listener itself is not built in this slice.
it('renders a VCALENDAR with one VEVENT per routine in UTC', () => {
  const ics = renderIcalendar(
    [{ id: 'r1', title: 'Daily sync', start: Date.UTC(2026, 11, 4, 9, 0), durationMs: 30 * 60 * 1000 }],
    Date.UTC(2026, 11, 3, 0, 0),
  );
  expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  expect(ics).toContain('BEGIN:VEVENT\r\n');
  expect(ics).toContain('UID:r1@agentdesk\r\n');
  expect(ics).toContain('DTSTART:20261204T090000Z\r\n');
  expect(ics).toContain('DTEND:20261204T093000Z\r\n');
  expect(ics).toContain('SUMMARY:Daily sync\r\n');
});

it('escapes commas, semicolons, backslashes and newlines in text', () => {
  const ics = renderIcalendar(
    [{ id: 'r2', title: 'a,b;c\\d\ne', start: Date.UTC(2026, 11, 4, 9, 0), durationMs: 60000 }],
    Date.UTC(2026, 11, 3),
  );
  expect(ics).toContain('SUMMARY:a\\,b\\;c\\\\d\\ne\r\n');
});

it('folds lines longer than 75 octets with a leading space', () => {
  const title = 'x'.repeat(100);
  const ics = renderIcalendar([{ id: 'r3', title, start: Date.UTC(2026, 11, 4, 9, 0), durationMs: 60000 }], Date.UTC(2026, 11, 3));
  for (const line of ics.split('\r\n')) expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
  expect(ics).toContain('\r\n x');
});

it('lists only routines that start at or after now', () => {
  const now = Date.UTC(2026, 11, 3, 0, 0);
  const ics = renderIcalendar(
    [
      { id: 'past', title: 'old', start: now - 1000, durationMs: 1000 },
      { id: 'future', title: 'new', start: now + 1000, durationMs: 1000 },
    ],
    now,
  );
  expect(ics).not.toContain('UID:past@agentdesk');
  expect(ics).toContain('UID:future@agentdesk');
});

it('generates a 32-byte URL-safe path secret', () => {
  expect(feedPathSecret()).toMatch(/^[A-Za-z0-9_-]{43}$/);
});
