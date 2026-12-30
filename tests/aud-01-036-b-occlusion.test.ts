import { describe, it, expect } from 'vitest';
import { visibleRegions, type Rect } from '../server/overlay-occlusion';

const area = (rs: Rect[]) => rs.reduce((sum, r) => sum + r.w * r.h, 0);

// Spec file 01 row 036: overlays stay visible only over unobstructed regions of the target window.
describe('AUD-01-036-B occlusion subtraction', () => {
  it('keeps the whole target when nothing occludes it', () => {
    expect(visibleRegions({ x: 0, y: 0, w: 100, h: 100 }, [{ x: 200, y: 0, w: 50, h: 50 }])).toEqual([
      { x: 0, y: 0, w: 100, h: 100 },
    ]);
  });

  it('removes a side that a neighbouring window covers', () => {
    expect(visibleRegions({ x: 0, y: 0, w: 100, h: 100 }, [{ x: 50, y: 0, w: 100, h: 100 }])).toEqual([
      { x: 0, y: 0, w: 50, h: 100 },
    ]);
  });

  it('leaves a frame of up to four pieces around a centred occluder, with the exact remaining area', () => {
    const target = { x: 0, y: 0, w: 100, h: 100 };
    const occluder = { x: 25, y: 25, w: 50, h: 50 };
    const parts = visibleRegions(target, [occluder]);
    expect(parts.length).toBeLessThanOrEqual(4);
    expect(area(parts)).toBe(10000 - 2500);
    for (const p of parts) {
      const overlaps = p.x < 75 && p.x + p.w > 25 && p.y < 75 && p.y + p.h > 25;
      expect(overlaps).toBe(false);
    }
  });

  it('returns nothing when an occluder covers the whole target', () => {
    expect(visibleRegions({ x: 10, y: 10, w: 20, h: 20 }, [{ x: 0, y: 0, w: 100, h: 100 }])).toEqual([]);
  });
});
