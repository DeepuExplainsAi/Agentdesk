// AUD-00-026-A: drag-to-select region geometry. Pure; the overlay window is created by the caller.
export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function marqueeRect(a: Point, b: Point, bounds: Rect): Rect {
  const left = Math.max(bounds.x, Math.min(a.x, b.x));
  const top = Math.max(bounds.y, Math.min(a.y, b.y));
  const right = Math.min(bounds.x + bounds.width, Math.max(a.x, b.x));
  const bottom = Math.min(bounds.y + bounds.height, Math.max(a.y, b.y));
  return { x: left, y: top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}
