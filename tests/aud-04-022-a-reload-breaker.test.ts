// AUD-04-022-A: runtime renderer reload circuit breaker. Up to 3 automatic reloads per rolling 60 s window; a fourth
// crash inside the window asks the user (reload manually or quit) instead of reloading again.
import { describe, it, expect } from 'vitest';
import { RendererReloadBreaker, RENDERER_RELOAD } from '../desktop/renderer-reload-breaker';

describe('renderer reload breaker', () => {
  it('uses 3 reloads per 60,000 ms', () => {
    expect(RENDERER_RELOAD).toEqual({ maxReloads: 3, windowMs: 60_000 });
  });

  it('reloads the first three crashes inside the window', () => {
    const b = new RendererReloadBreaker();
    expect(b.onCrash(0)).toBe('reload');
    expect(b.onCrash(1_000)).toBe('reload');
    expect(b.onCrash(2_000)).toBe('reload');
  });

  it('prompts on the fourth crash inside the window', () => {
    const b = new RendererReloadBreaker();
    b.onCrash(0);
    b.onCrash(1_000);
    b.onCrash(2_000);
    expect(b.onCrash(59_999)).toBe('prompt');
  });

  it('counts only reloads inside the rolling window', () => {
    const b = new RendererReloadBreaker();
    b.onCrash(0);
    b.onCrash(1_000);
    b.onCrash(2_000);
    expect(b.onCrash(60_000)).toBe('reload');
  });
});
