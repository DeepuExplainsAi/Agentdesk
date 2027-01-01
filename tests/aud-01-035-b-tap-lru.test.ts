import { it, expect } from 'vitest';
import { isSlowCall, ScreenshotWidthLru, scalePointer, SCREENSHOT_LRU_SIZE, SLOW_CALL_MS } from '../server/action-tap-timing';

// AUD-01-035-B: calls slower than 5000 ms are flagged; a 32-window LRU keeps the captured screenshot width per window so
// pointer coordinates scale from the captured pixels to the live window (HiDPI).
it('flags calls slower than 5000 ms and not calls at exactly 5000 ms', () => {
  expect(SLOW_CALL_MS).toBe(5_000);
  expect(isSlowCall(5_000)).toBe(false);
  expect(isSlowCall(5_001)).toBe(true);
});

it('keeps the 32 most recent window widths and evicts the least recently used', () => {
  expect(SCREENSHOT_LRU_SIZE).toBe(32);
  const lru = new ScreenshotWidthLru();
  for (let i = 0; i < 32; i++) lru.remember(`w${i}`, 1000 + i);
  lru.widthOf('w0');
  lru.remember('w32', 2000);
  expect(lru.widthOf('w0')).toBe(1000);
  expect(lru.widthOf('w1')).toBeUndefined();
  expect(lru.widthOf('w32')).toBe(2000);
  expect(lru.size()).toBe(32);
});

it('scales a pointer x from the captured width to the live width', () => {
  expect(scalePointer(100, 1000, 2000)).toBe(200);
  expect(scalePointer(333, 1000, 1000)).toBe(333);
  expect(() => scalePointer(1, 0, 1000)).toThrow();
});
