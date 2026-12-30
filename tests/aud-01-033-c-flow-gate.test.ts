import { describe, it, expect } from 'vitest';
import { frameSendDecision, RollingDimensions } from '../server/frame-flow-gate';
import { FRAME_FLOW } from '../server/frame-flow';

// Spec file 01 row 033: max 4 unacknowledged frames in flight; 4 MiB send buffer; 120 unacknowledged before dropping;
// 4,096 rolling frame dimension entries.
describe('AUD-01-033-C frame send gate', () => {
  it('sends while under the in-flight and buffer limits', () => {
    expect(frameSendDecision({ inFlight: 3, bufferedBytes: 0, unacked: 3 })).toBe('send');
  });

  it('holds at 4 frames in flight', () => {
    expect(frameSendDecision({ inFlight: FRAME_FLOW.maxInFlight, bufferedBytes: 0, unacked: 4 })).toBe('hold');
  });

  it('holds when the send buffer reaches 4 MiB', () => {
    expect(frameSendDecision({ inFlight: 1, bufferedBytes: 4_194_304, unacked: 1 })).toBe('hold');
    expect(frameSendDecision({ inFlight: 1, bufferedBytes: 4_194_303, unacked: 1 })).toBe('send');
  });

  it('drops frames once 120 are unacknowledged', () => {
    expect(frameSendDecision({ inFlight: 4, bufferedBytes: 0, unacked: 119 })).toBe('hold');
    expect(frameSendDecision({ inFlight: 4, bufferedBytes: 0, unacked: 120 })).toBe('drop');
  });
});

describe('AUD-01-033-C rolling dimension entries', () => {
  it('keeps at most 4,096 entries and drops the oldest', () => {
    const r = new RollingDimensions();
    for (let i = 0; i < FRAME_FLOW.dimensionEntries + 5; i += 1) r.push({ width: i, height: 1 });
    expect(r.size()).toBe(4096);
    expect(r.oldest()).toEqual({ width: 5, height: 1 });
  });
});
