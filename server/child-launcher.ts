// Spec file 00 row 151 (AUD-01-049): chooses the utility child or direct spawning for each launch.
// A failed start falls back to direct for that launch; StartupFallback makes direct sticky after 3 failures.
import { StartupFallback } from './child-fallback';
import type { UtilityChild } from './utility-launcher';

export type ChildSession = { mode: 'utility'; child: UtilityChild } | { mode: 'direct' };

export function createChildLauncher(start: () => Promise<UtilityChild>) {
  const fallback = new StartupFallback();
  return {
    async session(): Promise<ChildSession> {
      if (fallback.mode() === 'direct') return { mode: 'direct' };
      try {
        const child = await start();
        fallback.recordStartupSuccess();
        return { mode: 'utility', child };
      } catch {
        fallback.recordStartupFailure();
        return { mode: 'direct' };
      }
    },
    mode: () => fallback.mode(),
  };
}
