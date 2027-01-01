import { it, expect } from 'vitest';
import { renderIcalendar, CALENDAR_HORIZON_DAYS } from '../server/calendar-feed';

// Spec file 04 section 6 (AUD-04-006-B): the calendar feed horizon is up to 44 days. Routine events that start after the
// horizon are not rendered; events that already started are not rendered either.
const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 3, 9, 0, 0);
const event = (id: string, start: number) => ({ id, title: id, start, durationMs: 60000 });

it('sets the calendar horizon at 44 days', () => {
  expect(CALENDAR_HORIZON_DAYS).toBe(44);
});

it('renders events inside the horizon and drops the ones past it or already started', () => {
  const ics = renderIcalendar(
    [event('inside', now + 10 * DAY), event('edge-out', now + 45 * DAY), event('started', now - 1000)],
    now,
  );
  expect(ics).toContain('UID:inside@agentdesk');
  expect(ics).not.toContain('UID:edge-out@agentdesk');
  expect(ics).not.toContain('UID:started@agentdesk');
});
