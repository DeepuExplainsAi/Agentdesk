// AUD-00-174-A: add, edit and delete an address proxy in the browser_proxies table (AUD-03-067).
// The password is sealed with the row key (row-seal) and opened by browser-proxy-route. A proxy linked to a profile
// cannot be deleted.
import { randomBytes } from 'node:crypto';
import type { Store } from './db';
import { sealRow } from './row-seal';

export const PROXY_SCHEMES = ['socks5', 'http', 'https'] as const;

export interface AddressProxyInput {
  proxyId?: string;
  scheme: (typeof PROXY_SCHEMES)[number];
  host: string;
  port: number;
  username?: string;
  password?: string;
}

function validate(input: AddressProxyInput) {
  if (!(PROXY_SCHEMES as readonly string[]).includes(input.scheme)) throw new Error('Choose socks5, http or https');
  if (typeof input.host !== 'string' || input.host.length < 1 || input.host.length > 255 || /\s/.test(input.host))
    throw new Error('Enter a host of 1 to 255 characters without spaces');
  if (!Number.isInteger(input.port) || input.port < 1 || input.port > 65535) throw new Error('Port must be 1 to 65535');
  if (input.password !== undefined && !input.username) throw new Error('A password needs a username');
}

export function saveAddressProxy(store: Store, rowKey: Buffer, input: AddressProxyInput): string {
  validate(input);
  const now = new Date().toISOString();
  if (input.proxyId === undefined) {
    const id = randomBytes(16).toString('hex');
    const blob = input.password !== undefined ? Buffer.from(sealRow(rowKey, 'browser_proxies', id, input.password), 'utf8') : null;
    store.db
      .prepare(
        "INSERT INTO browser_proxies(proxy_id, kind, scheme, host, port, username, password_blob, member_id, created_at, updated_at) VALUES(?, 'address', ?, ?, ?, ?, ?, NULL, ?, ?)",
      )
      .run(id, input.scheme, input.host, input.port, input.username ?? null, blob, now, now);
    return id;
  }
  const existing = store.db
    .prepare("SELECT proxy_id, password_blob FROM browser_proxies WHERE proxy_id=? AND kind='address'")
    .get(input.proxyId) as { proxy_id: string; password_blob: unknown } | undefined;
  if (!existing) throw new Error('Proxy not found');
  // A password left undefined on edit keeps the sealed value already stored.
  const blob =
    input.password !== undefined
      ? Buffer.from(sealRow(rowKey, 'browser_proxies', existing.proxy_id, input.password), 'utf8')
      : (existing.password_blob as Buffer | null);
  store.db
    .prepare(
      "UPDATE browser_proxies SET scheme=?, host=?, port=?, username=?, password_blob=?, updated_at=? WHERE proxy_id=? AND kind='address'",
    )
    .run(input.scheme, input.host, input.port, input.username ?? null, blob, now, existing.proxy_id);
  return existing.proxy_id;
}

export function deleteAddressProxy(store: Store, proxyId: string): void {
  const linked = store.db
    .prepare('SELECT COUNT(*) AS n FROM browser_profile_links WHERE proxy_id=?')
    .get(proxyId) as { n: number };
  if (linked.n > 0) throw new Error('This proxy is in use by a profile; reassign the profile first');
  store.db.prepare("DELETE FROM browser_proxies WHERE proxy_id=? AND kind='address'").run(proxyId);
}
