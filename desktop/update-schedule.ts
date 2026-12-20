// Spec file 01, section 8.9: application update checks 12 s after launch, then hourly. Each check is bounded at 90 s.
import { nextUpdateCheck, UPDATE_CHECK_TIMEOUT_MS } from '../server/update-timing';

export function startUpdateSchedule(options: {
  launchedAt: number;
  check: () => Promise<unknown>;
  now?: () => number;
  onError?: (error: unknown) => void;
}): { stop: () => void } {
  const now = options.now ?? (() => Date.now());
  let lastCheckAt: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const schedule = () => {
    if (stopped) return;
    const delay = Math.max(0, nextUpdateCheck(lastCheckAt, options.launchedAt) - now());
    timer = setTimeout(run, delay);
  };

  const run = async () => {
    timer = undefined;
    let limit: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        options.check(),
        new Promise((_, reject) => {
          limit = setTimeout(() => reject(new Error('Update check timed out')), UPDATE_CHECK_TIMEOUT_MS);
        }),
      ]);
    } catch (error) {
      options.onError?.(error);
    } finally {
      clearTimeout(limit);
    }
    lastCheckAt = now();
    schedule();
  };

  schedule();
  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}
