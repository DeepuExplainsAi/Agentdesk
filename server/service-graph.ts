// Spec file 01, section 8.9: dependency-ordered service start. Pure. Unknown dependencies and cycles are refused.
export type ServiceNode = { name: string; dependsOn: string[] };

export function startOrder(services: ServiceNode[]): string[] {
  const byName = new Map(services.map((s) => [s.name, s]));
  for (const s of services)
    for (const dep of s.dependsOn)
      if (!byName.has(dep)) throw new Error(`Service ${s.name} depends on an unknown service ${dep}`);
  const order: string[] = [];
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (name: string) => {
    const current = state.get(name);
    if (current === 'done') return;
    if (current === 'visiting') throw new Error(`Dependency cycle at ${name}`);
    state.set(name, 'visiting');
    for (const dep of byName.get(name)!.dependsOn) visit(dep);
    state.set(name, 'done');
    order.push(name);
  };
  for (const s of services) visit(s.name);
  return order;
}
