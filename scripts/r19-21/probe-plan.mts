// Groups layout probes by device scale. Each group gets its own app stack: the owner is created on the
// first run of a stack, so a second scale on the same stack would meet Sign in, not Create owner.
export type PlannedProbe = { id: string; scale: number };
export type ProbeGroup<T extends PlannedProbe> = { scale: number; probes: T[] };

export function planStacks<T extends PlannedProbe>(probes: T[]): ProbeGroup<T>[] {
  const groups = new Map<number, T[]>();
  for (const probe of probes) {
    const list = groups.get(probe.scale) ?? [];
    list.push(probe);
    groups.set(probe.scale, list);
  }
  return [...groups.entries()].map(([scale, list]) => ({ scale, probes: list }));
}
