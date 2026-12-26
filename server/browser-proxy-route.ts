// Spec file 01 row 42 (AUD-01-014-B): the proxy route a named browser profile uses. The route comes from the profile's link to
// an address proxy (browser tables, AUD-03-067). The password stays sealed in the row and is opened only here, with the row key.
// A computer relay is not an address route, so it yields no route.
import type { Store } from './db';
import { openRow } from './row-seal';

export type ProxyRoute = { server: string; username?: string; password?: string };

export function proxyRouteForProfile(store: Store, profileId: string, rowKey: Buffer): ProxyRoute | null {
  const link = store.db
    .prepare('SELECT proxy_id FROM browser_profile_links WHERE profile_id = ?')
    .get(profileId) as { proxy_id: string } | undefined;
  if (!link) return null;
  const proxy = store.db
    .prepare('SELECT proxy_id, kind, scheme, host, port, username, password_blob FROM browser_proxies WHERE proxy_id = ?')
    .get(link.proxy_id) as
    | {
        proxy_id: string;
        kind: string;
        scheme: string | null;
        host: string | null;
        port: number | null;
        username: string | null;
        password_blob: Uint8Array | string | null;
      }
    | undefined;
  if (!proxy || proxy.kind !== 'address' || !proxy.scheme || !proxy.host || !proxy.port) return null;
  const route: ProxyRoute = { server: `${proxy.scheme}://${proxy.host}:${proxy.port}` };
  if (proxy.username) route.username = proxy.username;
  // The sealed text is stored as bytes in a BLOB column; open it from its text form.
  if (proxy.password_blob) {
    // node:sqlite returns BLOB values as Uint8Array, which has no text encoding of its own; Buffer.from reads the bytes.
    const sealed = typeof proxy.password_blob === 'string' ? proxy.password_blob : Buffer.from(proxy.password_blob).toString('utf8');
    route.password = openRow(rowKey, 'browser_proxies', proxy.proxy_id, sealed);
  }
  return route;
}
