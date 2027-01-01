import { it, expect } from 'vitest';
import { MUX_FRAME_TYPES, CreditWindow } from '../server/egress-mux';

// AUD-01-030-A: egress multiplexer frame types and sliding-window unacknowledged byte credits. The window size is
// supplied by the caller; the spec names no value. Sending consumes credit, a credit frame returns it, and a send that
// would exceed the window is refused until credit comes back.
it('names the six multiplexer frame types', () => {
  expect([...MUX_FRAME_TYPES]).toEqual(['open', 'opened', 'refused', 'credit', 'data', 'close']);
});

it('blocks a send that exceeds the window until credit returns', () => {
  const w = new CreditWindow(100);
  expect(w.consume(60)).toBe('ok');
  expect(w.consume(50)).toBe('blocked');
  expect(w.available()).toBe(40);
  w.credit(60);
  expect(w.consume(50)).toBe('ok');
  expect(w.available()).toBe(50);
});

it('never grows beyond the window size', () => {
  const w = new CreditWindow(100);
  w.credit(500);
  expect(w.available()).toBe(100);
});
