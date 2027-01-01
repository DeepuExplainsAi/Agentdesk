// Spec file 01, section 8.9: idle-restart watcher. Polls the barriers every IDLE_POLL_MS and restarts once when the
// decision says so. Timers and clock are injected through the global timers, so tests can use fake timers.
import { IDLE_POLL_MS, restartDecision } from './idle-restart';

export function watchIdleRestart(opts: {
  barriers: () => readonly string[];
  hosted: boolean;
  jitterMs: number;
  onRestart: () => void;
  now: () => number;
}): () => void {
  const startedAt = opts.now();
  let stopped = false;
  const timer = setInterval(() => {
    if (stopped) return;
    const decision = restartDecision({
      open: opts.barriers(),
      hosted: opts.hosted,
      deferredMs: opts.now() - startedAt,
      jitterMs: opts.jitterMs,
    });
    if (decision === 'restart' || decision === 'forced-restart') {
      stopped = true;
      clearInterval(timer);
      opts.onRestart();
    }
  }, IDLE_POLL_MS);
  timer.unref?.();
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
