// Spec file 04 (AUD-04-044-A): installed vs managed resolution. A system-installed command is preferred only when the user
// chose it, or when it is complete and at least as new as the bundled managed copy. A binary marked hung (AUD-04-045-A)
// never runs first; the managed copy is used at once. Pure.

/** Compares dotted numeric versions. Missing parts count as 0. Returns a negative, zero, or positive number. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function resolveTool(input: {
  system: { version: string; complete: boolean };
  managedVersion: string;
  explicitlyChosen: boolean;
  hung: boolean;
}): 'system' | 'managed' {
  if (input.hung) return 'managed';
  if (input.explicitlyChosen) return 'system';
  const newEnough = compareVersions(input.system.version, input.managedVersion) >= 0;
  return input.system.complete && newEnough ? 'system' : 'managed';
}
