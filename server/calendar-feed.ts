// Spec file 01, section 6.1 row 7: iCalendar subscription feed body and path secret. Pure (no listener).
import { randomBytes } from 'node:crypto';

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

export function renderIcalendar(routines: FeedRoutine[], now: number): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agentdesk//Routines//EN', 'CALSCALE:GREGORIAN'];
  for (const r of routines.filter((x) => x.start >= now)) {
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
