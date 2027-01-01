// Spec file 04 (AUD-04-022-A): renderer reload breaker. Up to 3 automatic reloads in any rolling 60 s window. A crash past
// that asks the user (reload manually or quit) and is not reloaded. Pure: the caller passes the crash time.
export const RENDERER_RELOAD = { maxReloads: 3, windowMs: 60_000 } as const;

export class RendererReloadBreaker {
  private reloads: number[] = [];

  onCrash(now: number): 'reload' | 'prompt' {
    const floor = now - RENDERER_RELOAD.windowMs;
    this.reloads = this.reloads.filter((t) => t > floor);
    if (this.reloads.length >= RENDERER_RELOAD.maxReloads) return 'prompt';
    this.reloads.push(now);
    return 'reload';
  }
}
