// Spec file 01 row (AUD-01-007-A): keeps the run marker live. Clock and scheduler are injected so the
// heartbeat is testable without real time. The marker is written on start, every 60 s, and on quit or crash.
import { createRunMarker, heartbeat, markOsShutdown, markSleep, markWake, recordCrash, requestQuit, RUN_MARKER_HEARTBEAT_MS, setLifecycle, writeRunMarker, type RunMarker } from './run-marker';

export type Scheduled = { clear(): void };

export function startRunMarker(opts: {
  file: string;
  appVersion: string;
  clock: () => number;
  schedule: (fn: () => void, ms: number) => Scheduled;
}) {
  const now = opts.clock();
  let marker: RunMarker = setLifecycle(createRunMarker(opts.appVersion, now), 'running');
  writeRunMarker(opts.file, marker);

  const timer = opts.schedule(() => {
    marker = heartbeat(marker, opts.clock());
    writeRunMarker(opts.file, marker);
  }, RUN_MARKER_HEARTBEAT_MS);

  let stopped = false;
  const stop = () => {
    if (!stopped) {
      stopped = true;
      timer.clear();
    }
  };

  return {
    quit(reason: 'update' | 'session-end') {
      stop();
      marker = setLifecycle(requestQuit(marker, reason), 'exited');
      writeRunMarker(opts.file, marker);
    },
    sleep() {
      marker = markSleep(marker);
      writeRunMarker(opts.file, marker);
    },
    wake() {
      marker = markWake(marker);
      writeRunMarker(opts.file, marker);
    },
    osShutdown() {
      marker = markOsShutdown(marker);
      writeRunMarker(opts.file, marker);
    },
    crash(error: unknown) {
      marker = recordCrash(marker, {
        at: opts.clock(),
        message: error instanceof Error ? error.message : String(error),
        causes: causes(error),
      });
      writeRunMarker(opts.file, marker);
    },
  };
}

function causes(error: unknown): string[] {
  const out: string[] = [];
  let e: unknown = error;
  while (e instanceof Error && out.length < 3) {
    out.push(`${e.name}: ${e.message}`);
    e = (e as Error & { cause?: unknown }).cause;
  }
  return out;
}
