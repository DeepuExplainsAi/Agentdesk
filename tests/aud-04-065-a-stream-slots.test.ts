import { it, expect } from 'vitest';
import { StreamSlots, MAX_LIVE_STREAMS, RESERVATION_MS } from '../server/stream-caps';

// AUD-04-065-A: at most 4 live browser view streams. An excess open is rejected with HTTP 429. A reservation that is
// not connected within 60000 ms expires and frees its slot.
it('the caps are 4 streams and a 60000 ms reservation window', () => {
  expect(MAX_LIVE_STREAMS).toBe(4);
  expect(RESERVATION_MS).toBe(60_000);
});

it('the fifth open is rejected with HTTP 429', () => {
  const slots = new StreamSlots();
  for (let i = 0; i < 4; i++) expect(slots.reserve(`s${i}`, 0)).toEqual({ ok: true });
  expect(slots.reserve('s4', 0)).toEqual({ ok: false, status: 429, code: 'resource_limit' });
});

it('a reservation that is connected in time keeps its slot', () => {
  const slots = new StreamSlots();
  slots.reserve('s1', 0);
  expect(slots.connect('s1', 59_999)).toEqual({ ok: true });
  expect(slots.sweep(1_000_000)).toEqual([]);
  expect(slots.activeCount()).toBe(1);
});

it('an unconnected reservation expires after 60000 ms and frees its slot', () => {
  const slots = new StreamSlots();
  for (let i = 0; i < 4; i++) slots.reserve(`s${i}`, 0);
  expect(slots.sweep(59_999)).toEqual([]);
  expect(slots.sweep(60_000)).toEqual(['s0', 's1', 's2', 's3']);
  expect(slots.reserve('s4', 60_000)).toEqual({ ok: true });
});

it('connecting an expired reservation is refused', () => {
  const slots = new StreamSlots();
  slots.reserve('s1', 0);
  expect(slots.connect('s1', 60_000)).toEqual({ ok: false, code: 'expired' });
});

it('releasing a stream frees its slot', () => {
  const slots = new StreamSlots();
  for (let i = 0; i < 4; i++) slots.reserve(`s${i}`, 0);
  slots.connect('s0', 0);
  slots.release('s0');
  expect(slots.reserve('s4', 0)).toEqual({ ok: true });
});
