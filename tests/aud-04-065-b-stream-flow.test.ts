import { it, expect } from 'vitest';
import { ViewerFlow, WRITE_BUFFER_MAX, MAX_FRAMES_IN_FLIGHT, ACK_DEADLINE_MS } from '../server/stream-flow';

// AUD-04-065-B: flow control for one live viewer. Write buffers are bounded at 4194304 bytes. At most 4 unacknowledged
// frames are in flight, each with a 1000 ms acknowledgement deadline. A viewer that falls behind is disconnected with
// WebSocket close code 1000 when more than 120 frames are unacknowledged or more than 4096 frames are remembered.
it('the flow constants match the spec', () => {
  expect(WRITE_BUFFER_MAX).toBe(4_194_304);
  expect(MAX_FRAMES_IN_FLIGHT).toBe(4);
  expect(ACK_DEADLINE_MS).toBe(1_000);
});

it('only 4 frames are in flight; the rest wait until an acknowledgement frees a slot', () => {
  const flow = new ViewerFlow();
  for (let seq = 1; seq <= 5; seq++) expect(flow.enqueue(seq, 10, 0)).toEqual({ ok: true });
  expect(flow.inFlightSeqs()).toEqual([1, 2, 3, 4]);
  flow.ack(1, 0);
  expect(flow.inFlightSeqs()).toEqual([2, 3, 4, 5]);
});

it('the write buffer refuses a frame that would pass 4194304 bytes', () => {
  const flow = new ViewerFlow();
  expect(flow.enqueue(1, WRITE_BUFFER_MAX, 0)).toEqual({ ok: true });
  expect(flow.enqueue(2, 1, 0)).toEqual({ ok: false, code: 'buffer_full' });
});

it('an unacknowledged frame past its 1000 ms deadline is reported overdue', () => {
  const flow = new ViewerFlow();
  flow.enqueue(1, 10, 0);
  expect(flow.overdue(999)).toEqual([]);
  expect(flow.overdue(1_000)).toEqual([1]);
});

it('more than 120 unacknowledged frames disconnects with close code 1000', () => {
  const flow = new ViewerFlow();
  for (let seq = 1; seq <= 120; seq++) flow.enqueue(seq, 1, 0);
  expect(flow.closeDecision()).toEqual({ close: false });
  flow.enqueue(121, 1, 0);
  expect(flow.closeDecision()).toEqual({ close: true, code: 1000, reason: 'fell_behind' });
});

it('more than 4096 remembered frames disconnects with close code 1000', () => {
  const flow = new ViewerFlow();
  for (let seq = 1; seq <= 4096; seq++) {
    flow.enqueue(seq, 1, 0);
    flow.ack(seq, 0);
  }
  expect(flow.closeDecision()).toEqual({ close: false });
  flow.enqueue(4097, 1, 0);
  flow.ack(4097, 0);
  expect(flow.closeDecision()).toEqual({ close: true, code: 1000, reason: 'fell_behind' });
});
