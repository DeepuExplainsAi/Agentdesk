import { describe, it, expect } from 'vitest';
import { LIVE_VIEW_LIMITS, upgradeStatus } from '../server/live-view-slots';
import { FRAME_FLOW, FRAME_JPEG_QUALITY } from '../server/frame-flow';
import { frameSendDecision } from '../server/frame-flow-gate';

// Spec file 01 row 063 (live browser view WebSocket gateway): JPEG 85; 4 max sessions; 60 s unconnected TTL;
// 4 frames in flight; 4 MiB socket buffer; 1 s move-coalesce hold; subprotocol token with constant-time match.
describe('AUD-01-063-A live browser view gateway proof', () => {
  it('streams JPEG at quality 85', () => {
    expect(FRAME_JPEG_QUALITY).toBe(85);
  });

  it('allows 4 sessions and expires an unconnected slot after 60 s', () => {
    expect(LIVE_VIEW_LIMITS).toEqual({ maxSessions: 4, unconnectedSlotMs: 60_000 });
  });

  it('keeps 4 frames in flight, 4 MiB buffered, and a 1 s move-coalesce hold', () => {
    expect(FRAME_FLOW.maxInFlight).toBe(4);
    expect(FRAME_FLOW.sendBufferBytes).toBe(4 * 1024 * 1024);
    expect(FRAME_FLOW.heldMoveCoalesceMs).toBe(1000);
    expect(frameSendDecision({ inFlight: 4, bufferedBytes: 0, unacked: 0 })).toBe('hold');
  });

  it('accepts a matching token in the subprotocol list and refuses anything else with 401', () => {
    expect(upgradeStatus('chat, bearer.s3cret', 's3cret')).toEqual({ status: 101, protocol: 'bearer.s3cret' });
    expect(upgradeStatus('bearer.wrong', 's3cret')).toEqual({ status: 401 });
    expect(upgradeStatus(undefined, 's3cret')).toEqual({ status: 401 });
  });
});
