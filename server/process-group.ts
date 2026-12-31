// Spec file 04 row (AUD-04-046), slice A: graceful termination of a managed process group, then a group-wide hard kill when
// the group is still alive after the grace window. The grace window is passed in; the spec names no value. Pure apart from
// the default signal and liveness functions, which are injectable.
export type GroupOutcome = 'exited' | 'killed';

export async function terminateGroup(options: {
  pgid: number;
  graceMs: number;
  signal?: (pgid: number, sig: 'SIGTERM' | 'SIGKILL') => void;
  alive?: (pgid: number) => boolean;
  sleep?: (ms: number) => Promise<void>;
  stepMs?: number;
}): Promise<GroupOutcome> {
  const signal =
    options.signal ??
    ((pgid, sig) => {
      try {
        process.kill(-pgid, sig);
      } catch {
        /* The group has already gone. */
      }
    });
  const alive =
    options.alive ??
    ((pgid) => {
      try {
        process.kill(-pgid, 0);
        return true;
      } catch {
        return false;
      }
    });
  const sleep = options.sleep ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const step = options.stepMs ?? 50;

  signal(options.pgid, 'SIGTERM');
  let waited = 0;
  while (waited < options.graceMs) {
    if (!alive(options.pgid)) return 'exited';
    await sleep(step);
    waited += step;
  }
  if (!alive(options.pgid)) return 'exited';
  signal(options.pgid, 'SIGKILL');
  return 'killed';
}
