// Spec file 01 row 40 (AUD-01-040): the project manifest shield. Pure.
// Inside an authorized writable root, a write to a hidden segment (a dot-directory or a dot-file such as a hook manifest)
// is denied. The spec names no list, so every hidden segment below the root counts. The root itself is not checked.
export function manifestWriteDenied(path: string, root: string): boolean {
  const normal = path.replace(/\\/g, '/');
  const base = root.replace(/\\/g, '/').replace(/\/+$/, '');
  if (normal !== base && !normal.startsWith(base + '/')) throw new Error('Path is outside the writable root');
  const relative = normal.slice(base.length).split('/').filter(Boolean);
  return relative.some((segment) => segment.startsWith('.'));
}
