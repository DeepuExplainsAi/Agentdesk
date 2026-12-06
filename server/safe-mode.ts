import { PublicError } from './public-error';
export const safeMode = () => process.env.AGENTDESK_SAFE_MODE === '1';
export function assertSpawnAllowed() {
  if (safeMode()) throw new PublicError('Safe mode disables process spawning, MCP and browser');
}
export function assertSafeCommand(command: string) {
  if (safeMode() && /^(runner\.|mcp\.|browser\.)/.test(command)) assertSpawnAllowed();
}

const processStops = new Set<() => void>();
export function trackProcess(stop: () => void) {
  processStops.add(stop);
  return () => processStops.delete(stop);
}
export function stopProcesses() {
  for (const stop of [...processStops]) stop();
}
export const trackedProcessCount = () => processStops.size;
