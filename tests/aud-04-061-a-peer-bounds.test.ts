import { it, expect } from 'vitest';
import { BRIDGE_TIMING, bridgeBackoffMs } from '../server/webrtc-bridge-policy';

// AUD-04-061-A: peer reconnect bounds. Initial peer attempts retry exponentially from 500 ms up to 30000 ms with a
// 30-second connection timeout; waiting for a sleeping host caps at 60000 ms. The values are the same ones the peer
// bridge uses (AUD-01-112-A), so this proof checks that the bridge keeps them.
// Label: proof test, passed on its first run (values were already in the bridge timing module).
it('keeps the peer bounds from the spec', () => {
  expect(bridgeBackoffMs(0)).toBe(500);
  expect(bridgeBackoffMs(20)).toBe(30_000);
  expect(BRIDGE_TIMING.connectMs).toBe(30_000);
  expect(BRIDGE_TIMING.hostWaitMs).toBe(60_000);
});
