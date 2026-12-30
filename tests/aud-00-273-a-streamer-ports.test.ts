import { describe, it, expect } from 'vitest';
import { streamerBasePorts, pickStreamerBasePort, STREAMER_UDP_PORTS } from '../server/streamer-ports';

// Spec file 00 row 273: dynamic base port family 47989 stepping by 32 up to 65514; 32 UDP WebRTC ports from 40000.
// Proof test over the module built under AUD-01-001-W; it passed on the first run.
describe('AUD-00-273-A streamer port family proof', () => {
  it('lists base ports from 47989 in steps of 32, none above 65514', () => {
    const bases = streamerBasePorts();
    expect(bases[0]).toBe(47989);
    expect(bases[1]).toBe(48021);
    expect(bases[bases.length - 1]).toBeLessThanOrEqual(65514);
    expect(bases[bases.length - 1] + 32).toBeGreaterThan(65514);
  });

  it('picks the first free base port, or null when every base is busy', () => {
    expect(pickStreamerBasePort(new Set([47989]))).toBe(48021);
    expect(pickStreamerBasePort(new Set(streamerBasePorts()))).toBeNull();
  });

  it('reserves 32 UDP WebRTC ports starting at 40000', () => {
    expect(STREAMER_UDP_PORTS).toHaveLength(32);
    expect(STREAMER_UDP_PORTS[0]).toBe(40000);
    expect(STREAMER_UDP_PORTS[31]).toBe(40031);
  });
});
