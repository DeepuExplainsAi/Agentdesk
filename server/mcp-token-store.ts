// Spec file 03 row 163 (AUD-03-080-A): the MCP OAuth token record per normalized remote MCP URL. Plaintext metadata in the
// store; access token, refresh token, client secret and registration info are each one sealed secret. The record is
// capped at 256 KiB across its sealed values.
import { createHash } from 'node:crypto';
import type { Store } from './db';
import type { Secrets } from './secrets';

export const MCP_TOKEN_ENVELOPE_BYTES = 256 * 1024;
const SCOPE_LIMIT = 1024;

export type McpTokenRecord = {
  clientId: string;
  clientSecret?: string;
  grantedScopes: string;
  registration?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  authorizationServerUrl: string;
};

/** Lower-case scheme and host, default port and fragment removed, trailing slash removed from a non-root path. */
export function normalizeMcpUrl(input: string): string {
  const url = new URL(input);
  url.hash = '';
  if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.toString();
}

export function mcpDigest(url: string): string {
  return createHash('sha256').update(normalizeMcpUrl(url)).digest('hex');
}

export function mcpSecretId(url: string, part: 'access' | 'refresh' | 'client' | 'registration'): string {
  return `mcp-token-${part}-${mcpDigest(url)}`;
}

export function saveMcpTokens(store: Store, secrets: Secrets, url: string, record: McpTokenRecord): void {
  const normalized = normalizeMcpUrl(url);
  if (record.grantedScopes.length > SCOPE_LIMIT) throw new Error('Granted scopes are limited to 1,024 characters');
  const values: Array<[Parameters<typeof mcpSecretId>[1], string | undefined]> = [
    ['access', record.accessToken],
    ['refresh', record.refreshToken],
    ['client', record.clientSecret],
    ['registration', record.registration],
  ];
  const total = values.reduce((sum, [, value]) => sum + Buffer.byteLength(value ?? '', 'utf8'), 0);
  if (total > MCP_TOKEN_ENVELOPE_BYTES) throw new Error('MCP token record exceeds 256 KiB');
  for (const [part, value] of values) {
    if (value) secrets.set(mcpSecretId(normalized, part), value);
    else secrets.remove(mcpSecretId(normalized, part));
  }
  store.put('mcpTokenRecords', {
    id: mcpDigest(normalized),
    url: normalized,
    clientId: record.clientId,
    grantedScopes: record.grantedScopes,
    expiresAt: record.expiresAt,
    authorizationServerUrl: record.authorizationServerUrl,
  });
}

export function loadMcpTokens(store: Store, secrets: Secrets, url: string): McpTokenRecord | undefined {
  const normalized = normalizeMcpUrl(url);
  const row = store.get<any>('mcpTokenRecords', mcpDigest(normalized));
  if (!row) return undefined;
  const accessToken = secrets.get(mcpSecretId(normalized, 'access'));
  if (accessToken === undefined) return undefined;
  return {
    clientId: row.clientId,
    clientSecret: secrets.get(mcpSecretId(normalized, 'client')),
    grantedScopes: row.grantedScopes,
    registration: secrets.get(mcpSecretId(normalized, 'registration')),
    accessToken,
    refreshToken: secrets.get(mcpSecretId(normalized, 'refresh')),
    expiresAt: row.expiresAt,
    authorizationServerUrl: row.authorizationServerUrl,
  };
}

/** Every stored record. An entry whose sealed values cannot be opened is reported alone and does not stop the others. */
export function listMcpTokens(
  store: Store,
  secrets: Secrets,
): Array<({ url: string } & McpTokenRecord) | { url: string; unreadable: true }> {
  return (store.all<any>('mcpTokenRecords') as Array<{ url: string }>).map((row) => {
    try {
      const record = loadMcpTokens(store, secrets, row.url);
      return record ? { url: row.url, ...record } : { url: row.url, unreadable: true as const };
    } catch {
      return { url: row.url, unreadable: true as const };
    }
  });
}
