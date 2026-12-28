import { it, expect } from 'vitest';
import { marqueeRect } from '../desktop/capture-marquee';

// AUD-00-026-A: drag-to-select region. The rectangle spans the two drag points and is clamped to the display bounds.
it('spans the two drag points regardless of drag direction', () => {
  const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
  expect(marqueeRect({ x: 100, y: 200 }, { x: 40, y: 50 }, bounds)).toEqual({ x: 40, y: 50, width: 60, height: 150 });
});

it('clamps the rectangle to the display bounds', () => {
  const bounds = { x: 0, y: 0, width: 1920, height: 1080 };
  expect(marqueeRect({ x: -50, y: 1000 }, { x: 2000, y: 1200 }, bounds)).toEqual({ x: 0, y: 1000, width: 1920, height: 80 });
});

it('returns an empty rectangle when the points are off-display', () => {
  const bounds = { x: 0, y: 0, width: 100, height: 100 };
  expect(marqueeRect({ x: 200, y: 200 }, { x: 300, y: 300 }, bounds).width).toBe(0);
});
