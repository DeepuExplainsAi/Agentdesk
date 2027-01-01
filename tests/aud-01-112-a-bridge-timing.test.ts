import { it, expect } from 'vitest';
import { BRIDGE_TIMING, bridgeBackoffMs, livenessAction, EarlyEventBuffer } from '../server/webrtc-bridge-policy';

// AUD-01-112-A: peer bridge timing. Connect limit 30 s, host wait 60 s, reconnect backoff from 500 ms doubling to 30 s,
// remote RPC deadline 630 s, reconnect after 2 missed 30 s liveness intervals, and an early event buffer of 1024 frames
// or 8 MiB.
it('names the bridge timing from the spec', () => {
  expect(BRIDGE_TIMING).toEqual({
    connectMs: 30_000,
    hostWaitMs: 60_000,
    backoffStartMs: 500,
    backoffMaxMs: 30_000,
    rpcDeadlineMs: 630_000,
    livenessMs: 30_000,
    livenessMissedLimit: 2,
    earlyFrames: 1_024,
    earlyBytes: 8_388_608,
  });
});

it('doubles the backoff from 500 ms and caps it at 30 s', () => {
  expect(bridgeBackoffMs(0)).toBe(500);
  expect(bridgeBackoffMs(1)).toBe(1_000);
  expect(bridgeBackoffMs(6)).toBe(30_000);
  expect(bridgeBackoffMs(20)).toBe(30_000);
});

it('reconnects after two missed liveness intervals and not before', () => {
  expect(livenessAction(1)).toBe('ok');
  expect(livenessAction(2)).toBe('reconnect');
});

it('buffers up to 1024 early frames and 8 MiB and refuses the next one', () => {
  const buf = new EarlyEventBuffer();
  for (let i = 0; i < 1024; i++) expect(buf.push(1)).toBe('ok');
  expect(buf.push(1)).toBe('full');
  const big = new EarlyEventBuffer();
  expect(big.push(8_388_608)).toBe('ok');
  expect(big.push(1)).toBe('bytes-full');
});
