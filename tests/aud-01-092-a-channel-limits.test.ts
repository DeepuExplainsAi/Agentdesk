import { it, expect } from 'vitest';
import { CHANNEL_DRIVER, uploadAllowed, backfillPagesAllowed } from '../server/channel-driver-limits';

// AUD-01-092-A: channel workspace driver limits. Uploads up to 100 MiB; backfill up to 5 pages of 200 messages.
it('names the channel driver limits', () => {
  expect(CHANNEL_DRIVER).toEqual({ uploadCapBytes: 100 * 1024 * 1024, backfillPages: 5, pageSize: 200 });
});

it('allows uploads up to 100 MiB and no more', () => {
  expect(uploadAllowed(100 * 1024 * 1024)).toBe(true);
  expect(uploadAllowed(100 * 1024 * 1024 + 1)).toBe(false);
});

it('backfills at most 5 pages', () => {
  expect(backfillPagesAllowed(4)).toBe(true);
  expect(backfillPagesAllowed(5)).toBe(false);
});
