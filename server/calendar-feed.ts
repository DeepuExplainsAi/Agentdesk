// Spec file 01, section 6.1 row 7: iCalendar subscription feed body and path secret. Pure (no listener).
import { randomBytes } from 'node:crypto';
import { checkLocalRequest } from './local-request-guard';

export type FeedRoutine = { id: string; title: string; start: number; durationMs: number };

function stamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line at 75 octets; continuation lines start with one space. */
function fold(line: string): string {
  const out: string[] = [];
  let current = '';
  let size = 0;
  let limit = 75;
  for (const ch of line) {
    const bytes = Buffer.byteLength(ch, 'utf8');
    if (size + bytes > limit) {
      out.push(current);
      current = '';
      size = 0;
      limit = 74;
    }
    current += ch;
    size += bytes;
  }
  out.push(current);
  return out.join('\r\n ');
}

/** AUD-04-006-B: the feed shows routine events up to 44 days ahead. */
export const CALENDAR_HORIZON_DAYS = 44;

export function renderIcalendar(routines: FeedRoutine[], now: number): string {
  const end = now + CALENDAR_HORIZON_DAYS * 24 * 60 * 60 * 1000;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agentdesk//Routines//EN', 'CALSCALE:GREGORIAN'];
  for (const r of routines.filter((x) => x.start >= now && x.start < end)) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${r.id}@agentdesk`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(r.start)}`,
      `DTEND:${stamp(r.start + r.durationMs)}`,
      `SUMMARY:${escapeText(r.title)}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** A 32-byte random URL-safe path secret for the feed URL. */
export function feedPathSecret(): string {
  return randomBytes(32).toString('base64url');
}

export type FeedRequest = {
  method: string;
  host: string;
  allowedHosts: readonly string[];
  origin?: string;
  pathSecret: string;
  expectedSecret: string;
  routines: FeedRoutine[];
  now: number;
};

export type FeedResponse = { status: number; contentType?: string; body?: string };

/** Feed handler (spec file 01, row 7): loopback Host, no Origin, constant-time path secret, GET only. */
export function handleCalendarFeed(req: FeedRequest): FeedResponse {
  const guard = checkLocalRequest({
    host: req.host,
    allowedHosts: req.allowedHosts,
    allowedOrigins: [],
    method: 'GET',
    origin: req.origin,
    token: req.pathSecret,
    expectedToken: req.expectedSecret,
    contentLength: 0,
    bodyLimit: 0,
    forbidOrigin: true,
  });
  if (!guard.ok && guard.reason === 'host') return { status: 421 };
  if (!guard.ok && guard.reason === 'origin') return { status: 403 };
  if (req.method.toUpperCase() !== 'GET') return { status: 405 };
  if (!guard.ok) return { status: 404 };
  return {
    status: 200,
    contentType: 'text/calendar; charset=utf-8',
    body: renderIcalendar(req.routines, req.now),
  };
}
