// Spec file 01 row 036: subtract occluding application rectangles from a highlight target. Pure.
export type Rect = { x: number; y: number; w: number; h: number };

function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** a minus b, as up to four rectangles (top, bottom, left, right bands). */
function subtract(a: Rect, b: Rect): Rect[] {
  if (!intersects(a, b)) return [a];
  const out: Rect[] = [];
  const top = Math.max(a.y, b.y);
  const bottom = Math.min(a.y + a.h, b.y + b.h);
  const left = Math.max(a.x, b.x);
  const right = Math.min(a.x + a.w, b.x + b.w);
  if (b.y > a.y) out.push({ x: a.x, y: a.y, w: a.w, h: b.y - a.y });
  if (b.y + b.h < a.y + a.h) out.push({ x: a.x, y: b.y + b.h, w: a.w, h: a.y + a.h - (b.y + b.h) });
  if (b.x > a.x) out.push({ x: a.x, y: top, w: b.x - a.x, h: bottom - top });
  if (b.x + b.w < a.x + a.w) out.push({ x: b.x + b.w, y: top, w: a.x + a.w - (b.x + b.w), h: bottom - top });
  return out;
}

/** The parts of the target not covered by any occluder. */
export function visibleRegions(target: Rect, occluders: Rect[]): Rect[] {
  let parts: Rect[] = [target];
  for (const occ of occluders) parts = parts.flatMap((p) => subtract(p, occ));
  return parts;
}
