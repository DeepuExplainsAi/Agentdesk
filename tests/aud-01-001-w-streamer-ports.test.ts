import { it, expect } from 'vitest';
import { streamerBasePorts, pickStreamerBasePort, STREAMER_UDP_PORTS } from '../server/streamer-ports';

// Spec file 01, section 6.1 row 3: loopback base port family 47989, stepping by 32, up to 65514; and 32 UDP WebRTC
// ports starting at 40000.
it('lists the base port family from 47989 by 32 up to 65514', () => {
  const ports = streamerBasePorts();
  expect(ports[0]).toBe(47989);
  expect(ports[1]).toBe(48021);
  expect(ports[ports.length - 1]).toBeLessThanOrEqual(65514);
  expect(ports[ports.length - 1] + 32).toBeGreaterThan(65514);
  expect(new Set(ports).size).toBe(ports.length);
  expect(ports.length).toBe(548);
});

it('picks the first free base port and reports none when all are busy', () => {
  expect(pickStreamerBasePort(new Set())).toBe(47989);
  expect(pickStreamerBasePort(new Set([47989]))).toBe(48021);
  const all = new Set(streamerBasePorts());
  expect(pickStreamerBasePort(all)).toBeNull();
});

it('has 32 UDP WebRTC ports from 40000', () => {
  expect(STREAMER_UDP_PORTS).toHaveLength(32);
  expect(STREAMER_UDP_PORTS[0]).toBe(40000);
  expect(STREAMER_UDP_PORTS[31]).toBe(40031);
});
