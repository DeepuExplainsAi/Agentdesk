// Spec file 01 row 034: local IPC endpoint naming and owner-only socket directory. Pure.
import { socketPathFits } from './socket-path-limits';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SOCKET_DIR_MODE = 0o700;

/** Windows: a named pipe carrying the persistent UUID. POSIX: a socket in the owner-only directory, within the OS cap. */
export function localEndpoint(input: { platform: string; uuid: string; dir: string }): string {
  if (!UUID_RE.test(input.uuid)) throw new Error('Endpoint UUID is malformed');
  if (input.platform === 'win32') return `\\\\.\\pipe\\agentdesk-${input.uuid}`;
  const path = `${input.dir}/${input.uuid}.sock`;
  if (!socketPathFits(path, input.platform)) throw new Error('Socket path exceeds the OS path length');
  return path;
}

export function socketDirModeOk(mode: number): boolean {
  return (mode & 0o777) === SOCKET_DIR_MODE;
}
