import { PublicError } from './public-error';
import { lstatSync } from 'node:fs';
import { resolve, relative, sep, isAbsolute } from 'node:path';
/** Synchronous preflight: no async gap between validation and filesystem operations.
 * Host filesystem ownership remains trusted; not a sandbox against an OS-level attacker.
 */
export function safePath(root: string, ...parts: string[]) {
  const base = resolve(root),
    target = resolve(base, ...parts),
    rel = relative(base, target);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))
    throw new PublicError('Workspace path is outside its root');
  const paths = [
    base,
    ...rel
      .split(sep)
      .filter(Boolean)
      .map((_, i, all) => resolve(base, ...all.slice(0, i + 1))),
  ];
  for (const path of paths) {
    try {
      if (lstatSync(path).isSymbolicLink())
        throw new PublicError('Symbolic links are not allowed in managed workspace paths');
    } catch (e: any) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
  return target;
}
