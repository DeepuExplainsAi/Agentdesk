import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** True where the process table is readable from procfs (Linux). macOS and Windows have no /proc. */
export function procfsAvailable(root = '/proc') {
  return existsSync(join(root, 'self', 'stat'));
}
