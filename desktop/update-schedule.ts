// Spec file 01, section 8.9: periodic checks with injected timings.
// The application update check runs 12 s after launch, then hourly; the forced minimum-version check runs 15 s after boot, then every 6 hours.
import {
  UPDATE_FIRST_CHECK_MS,
  UPDATE_INTERVAL_MS,
  UPDATE_CHECK_TIMEOUT_MS,
  MIN_VERSION_FIRST_MS,
  MIN_VERSION_INTERVAL_MS,
  MIN_VERSION_HTTP_TIMEOUT_MS,
} from '../server/update-timing';

export function startCheckSchedule(options: {
  launchedAt: number;
  firstDelayMs: number;
  intervalMs: number;
  timeoutMs: number;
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
    const due = lastCheckAt === null ? options.launchedAt + options.firstDelayMs : lastCheckAt + options.intervalMs;
    timer = setTimeout(run, Math.max(0, due - now()));
  };

  const run = async () => {
    timer = undefined;
    let limit: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        options.check(),
        new Promise((_, reject) => {
          limit = setTimeout(() => reject(new Error('Check timed out')), options.timeoutMs);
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

export function startUpdateSchedule(options: {
  launchedAt: number;
  check: () => Promise<unknown>;
  now?: () => number;
  onError?: (error: unknown) => void;
}): { stop: () => void } {
  return startCheckSchedule({
    ...options,
    firstDelayMs: UPDATE_FIRST_CHECK_MS,
    intervalMs: UPDATE_INTERVAL_MS,
    timeoutMs: UPDATE_CHECK_TIMEOUT_MS,
  });
}

export function startMinimumVersionSchedule(options: {
  launchedAt: number;
  check: () => Promise<unknown>;
  now?: () => number;
  onError?: (error: unknown) => void;
}): { stop: () => void } {
  return startCheckSchedule({
    ...options,
    firstDelayMs: MIN_VERSION_FIRST_MS,
    intervalMs: MIN_VERSION_INTERVAL_MS,
    timeoutMs: MIN_VERSION_HTTP_TIMEOUT_MS,
  });
}
