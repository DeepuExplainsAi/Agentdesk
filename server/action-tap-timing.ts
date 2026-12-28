// AUD-01-035-B: slow-call flag, screenshot width LRU and pointer scaling for the action tap. Pure.
export const SLOW_CALL_MS = 5_000;
export const SCREENSHOT_LRU_SIZE = 32;

export function isSlowCall(durationMs: number): boolean {
  return durationMs > SLOW_CALL_MS;
}

/** Maps window id to the pixel width of the screenshot it was captured at. The least recently used entry is evicted. */
export class ScreenshotWidthLru {
  private readonly widths = new Map<string, number>();

  remember(windowId: string, capturedWidth: number): void {
    this.widths.delete(windowId);
    this.widths.set(windowId, capturedWidth);
    if (this.widths.size > SCREENSHOT_LRU_SIZE) {
      const oldest = this.widths.keys().next().value as string;
      this.widths.delete(oldest);
    }
  }

  /** Reading an entry makes it the most recently used. */
  widthOf(windowId: string): number | undefined {
    const w = this.widths.get(windowId);
    if (w !== undefined) {
      this.widths.delete(windowId);
      this.widths.set(windowId, w);
    }
    return w;
  }

  size(): number {
    return this.widths.size;
  }
}

export function scalePointer(x: number, capturedWidth: number, liveWidth: number): number {
  if (!(capturedWidth > 0)) throw new Error('captured width must be positive');
  return Math.round((x * liveWidth) / capturedWidth);
}
