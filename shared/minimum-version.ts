// Spec file 01, section 8.9 and file 02 section 1.2: forced minimum-version decision. Pure.
// Same encoding as numericVersion in desktop/update-manager.ts: major * 1000000 + minor * 1000 + patch.

export function numericSemver(value: string): number {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!parts) throw Error('Version must be numeric semver');
  return Number(parts[1]) * 1000000 + Number(parts[2]) * 1000 + Number(parts[3]);
}

/** 'locked' when the current client is below the required mandatory version; a null threshold locks nothing. */
export function minimumVersionDecision(current: string, required: string | null): 'ok' | 'locked' {
  const now = numericSemver(current);
  if (required === null) return 'ok';
  return now < numericSemver(required) ? 'locked' : 'ok';
}
