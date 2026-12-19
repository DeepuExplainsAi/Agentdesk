import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { placedLayer, closedByMenu, type SurfaceKind } from '../src/layers';

const KINDS: SurfaceKind[] = [
  'page-panel',
  'drawer',
  'popover',
  'dialog',
  'menu',
  'sheet',
  'notice',
];
const scale = readFileSync('src/tokens.css', 'utf8');
const order = ['canvas', 'header', 'dropdown', 'panel', 'sheet', 'dialog', 'toast', 'tooltip'];

it('places every kind on a 3.2 scale token and no raw number', () => {
  for (const kind of KINDS) {
    const value = placedLayer(kind);
    expect(value).toMatch(/^var\(--layer-[a-z]+\)$/);
    const token = value.slice(4, -1);
    expect(scale).toContain(`${token}:`);
  }
});

it('keeps the scale order: panel below sheet, sheet below dialog, dialog below toast', () => {
  const value = (n: string) => Number(scale.match(new RegExp(`--layer-${n}: (\\d+);`))?.[1]);
  const nums = order.map(value);
  expect(nums.every((n) => Number.isFinite(n))).toBe(true);
  expect([...nums].sort((a, b) => a - b)).toEqual(nums);
});

it('a menu closes the panel only where it overlays the page, and always closes the sheet', () => {
  expect(closedByMenu(true)).toEqual(['page-panel', 'sheet']);
  expect(closedByMenu(false)).toEqual(['sheet']);
});
