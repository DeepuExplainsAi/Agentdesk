// Spec file 03 row 164 (AUD-03-081-A): MCP OAuth proxy settings. A versioned JSON record sealed in the secrets store.
// The bearer for a loopback proxy route is an HMAC of the route under the signing key, so it is deterministic.
import { createHmac, randomBytes } from 'node:crypto';
import type { Secrets } from './secrets';

export const PROXY_SETTINGS_VERSION = 1;
const SETTINGS_ID = 'mcp-proxy-settings';

export type ProxySettings = { version: number; port: number | null; signingKey: string };

function validPort(port: unknown): port is number | null {
  return port === null || (typeof port === 'number' && Number.isInteger(port) && port >= 1 && port <= 65535);
}

/** Reads the sealed settings, creating version 1 settings (no port, a new 256-bit key) on first use. */
export function loadProxySettings(secrets: Secrets): ProxySettings {
  const raw = secrets.get(SETTINGS_ID);
  if (raw === undefined) {
    const created: ProxySettings = { version: PROXY_SETTINGS_VERSION, port: null, signingKey: randomBytes(32).toString('hex') };
    secrets.set(SETTINGS_ID, JSON.stringify(created));
    return created;
  }
  const parsed = JSON.parse(raw) as ProxySettings;
  if (parsed.version !== PROXY_SETTINGS_VERSION) throw new Error('Unsupported MCP proxy settings version');
  if (!validPort(parsed.port)) throw new Error('MCP proxy port is invalid');
  return parsed;
}

/** Sets the loopback port: 1 to 65535, or null for an ephemeral port. */
export function setProxyPort(secrets: Secrets, port: number | null): void {
  if (!validPort(port)) throw new Error('MCP proxy port must be 1 to 65535 or null');
  const current = loadProxySettings(secrets);
  secrets.set(SETTINGS_ID, JSON.stringify({ ...current, port }));
}

/** The bearer value for a proxy route: HMAC-SHA256 of the route under the signing key, hex encoded. */
export function proxyBearer(signingKey: string, route: string): string {
  return createHmac('sha256', Buffer.from(signingKey, 'hex')).update(route).digest('hex');
}
