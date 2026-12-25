// Spec file 00 row 33 (AUD-00-019-A): the detached built-in browser window has a minimum of 480 x 360 pixels.
export const BROWSER_WINDOW_MIN = { width: 480, height: 360 };

export function clampBrowserWindowSize(size: { width: number; height: number }): { width: number; height: number } {
  for (const value of [size.width, size.height]) {
    if (!Number.isInteger(value) || value < 0) throw new Error('Window size must be a whole, non-negative number of pixels');
  }
  return {
    width: Math.max(size.width, BROWSER_WINDOW_MIN.width),
    height: Math.max(size.height, BROWSER_WINDOW_MIN.height),
  };
}
