// AUD-01-061-A: frame buffer for the live viewer stream. Refuses a frame that would exceed 32 frames or 1 MiB of
// bytes; the caller decides what to do with a refused frame. Pure.
export const VIEWER_FRAME_BUFFER = { maxFrames: 32, maxBytes: 1_048_576 } as const;

export class ViewerFrameBuffer {
  private readonly frames = new Map<string, number>();
  private total = 0;

  push(frameId: string, byteLength: number): 'ok' | 'full' | 'bytes-full' {
    if (this.frames.size >= VIEWER_FRAME_BUFFER.maxFrames) return 'full';
    if (this.total + byteLength > VIEWER_FRAME_BUFFER.maxBytes) return 'bytes-full';
    this.frames.set(frameId, byteLength);
    this.total += byteLength;
    return 'ok';
  }

  /** Removes an acknowledged frame and frees its bytes. Unknown ids are ignored. */
  ack(frameId: string): void {
    const n = this.frames.get(frameId);
    if (n === undefined) return;
    this.frames.delete(frameId);
    this.total -= n;
  }

  count(): number {
    return this.frames.size;
  }

  bytes(): number {
    return this.total;
  }
}
