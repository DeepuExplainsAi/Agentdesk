import { readFileSync, writeFileSync, renameSync } from 'node:fs';
export type Bounds = { x: number; y: number; width: number; height: number };
export type WindowState = Bounds & { maximized: boolean };
/** Ignore hostile/corrupt state; always restore a usable rectangle on a current monitor. */
export function restoreWindowState(value: unknown, workAreas: Bounds[]): WindowState {
  const fallback = workAreas[0] || { x: 0, y: 0, width: 1280, height: 850 };
  const v = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const valid = ['x', 'y', 'width', 'height'].every(
    (k) =>
      typeof v[k] === 'number' && Number.isSafeInteger(v[k]) && Math.abs(v[k] as number) < 100000,
  );
  const candidate = valid ? (v as unknown as Bounds) : fallback;
  const area =
    workAreas.find(
      (a) =>
        candidate.x < a.x + a.width &&
        candidate.x + candidate.width > a.x &&
        candidate.y < a.y + a.height &&
        candidate.y + candidate.height > a.y,
    ) || fallback;
  const width = Math.max(Math.min(640, area.width), Math.min(candidate.width, area.width));
  const height = Math.max(Math.min(480, area.height), Math.min(candidate.height, area.height));
  return {
    x: Math.max(area.x, Math.min(candidate.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(candidate.y, area.y + area.height - height)),
    width,
    height,
    maximized: v.maximized === true,
  };
}
export function readWindowState(path: string, workAreas: Bounds[]) {
  try {
    const data = readFileSync(path);
    if (data.length > 4096) throw Error('Window state size');
    return restoreWindowState(JSON.parse(data.toString()), workAreas);
  } catch {
    return restoreWindowState(undefined, workAreas);
  }
}
export function writeWindowState(path: string, state: WindowState) {
  try {
    writeFileSync(path + '.tmp', JSON.stringify(state), { mode: 0o600 });
    renameSync(path + '.tmp', path);
    return true;
  } catch {
    return false;
  }
}
