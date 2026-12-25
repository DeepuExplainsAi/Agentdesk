// Spec file 01 row 42 (AUD-01-014-B): proxy routing rule of a named profile. The profile's link to an address proxy (AUD-03-067
// tables) gives its route. The password is opened from its row-sealed form (table and proxy id bound as AAD). Computer relays
// and unlinked profiles have no address route.
import type { Store } from './db';
import { openRow } from './row-seal';

export type ProxyRoute = { server: string; username?: string; password?: string };

export function proxyRouteForProfile(store: Store, profileId: string, key: Buffer): ProxyRoute | null {
  const row = store.db
    .prepare(
      `SELECT p.proxy_id AS id, p.kind, p.scheme, p.host, p.port, p.username, p.password_blob
       FROM browser_profile_links l JOIN browser_proxies p ON p.proxy_id = l.proxy_id
       WHERE l.profile_id = ?`,
    )
    .get(profileId) as
    | {
        id: string;
        kind: string;
        scheme: string;
        host: string;
        port: number;
        username: string | null;
        password_blob: Uint8Array | null;
      }
    | undefined;
  if (!row || row.kind !== 'address') return null;
  const route: ProxyRoute = { server: `${row.scheme}://${row.host}:${row.port}` };
  if (row.username !== null) route.username = row.username;
  if (row.password_blob !== null) {
    route.password = openRow(key, 'browser_proxies', row.id, Buffer.from(row.password_blob).toString('utf8'));
  }
  return route;
}
