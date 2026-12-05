import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
/** Server only. No VITE_ variables, returned credentials, or logging. */
export function loadLocalEnvironment() {
  if (process.env.AGENTDESK_ENV_FILE === 'none') return;
  const path = resolve(process.env.AGENTDESK_ENV_FILE || '.env');
  if (existsSync(path)) loadEnvFile(path);
}
loadLocalEnvironment();
