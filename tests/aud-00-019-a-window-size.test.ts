import { it, expect } from 'vitest';
import { clampBrowserWindowSize, BROWSER_WINDOW_MIN } from '../server/browser-window-size';

// Spec file 00 row 33 (AUD-00-019), slice A: the detached built-in browser window is resizable with a minimum of 480x360.
// A requested size below the minimum is raised to the minimum on each side; sizes at or above it are kept.
it('the minimum is 480 by 360', () => {
  expect(BROWSER_WINDOW_MIN).toEqual({ width: 480, height: 360 });
});

it('a size below the minimum is raised per side; a larger size is kept', () => {
  expect(clampBrowserWindowSize({ width: 200, height: 900 })).toEqual({ width: 480, height: 900 });
  expect(clampBrowserWindowSize({ width: 800, height: 100 })).toEqual({ width: 800, height: 360 });
  expect(clampBrowserWindowSize({ width: 480, height: 360 })).toEqual({ width: 480, height: 360 });
});

it('a non-finite or fractional size is refused', () => {
  expect(() => clampBrowserWindowSize({ width: Number.NaN, height: 400 })).toThrow(/size/);
  expect(() => clampBrowserWindowSize({ width: 500.5, height: 400 })).toThrow(/size/);
});
