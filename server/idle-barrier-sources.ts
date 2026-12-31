// Spec file 01 section 8.9 (AUD-01-115-A): reads the 14 idle-restart barriers. Each barrier has its own source.
// A barrier with no source supplied counts as open, so a restart never proceeds on missing data.
import { IDLE_RESTART_BARRIERS, type Barrier } from './idle-restart';

export type BarrierSources = Partial<Record<Barrier, () => boolean>>;

export function collectOpenBarriers(sources: BarrierSources): Barrier[] {
  return IDLE_RESTART_BARRIERS.filter((barrier) => {
    const source = sources[barrier];
    return source === undefined ? true : source();
  });
}
