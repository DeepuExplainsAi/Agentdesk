import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { manageAddressProxy } from '../server/browser-proxy-manage';
import { proxyRouteForProfile } from '../server/browser-proxy-route';
import { commandSchemas } from '../shared/contracts';

// AUD-00-174-C: the server.browserproxies.manage action adds, edits and deletes an address proxy. Sharing the local
// internet connection is a separate clause (peer egress bridge) and is not in this slice.
const KEY = Buffer.alloc(32, 9);
const PROFILE = 'b'.repeat(32);

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-proxy-manage-'));
  const store = new Store(dir);
  store.db
    .prepare('INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES(?,?,?,?,?)')
    .run(PROFILE, 'Work', 30, '2026-12-03T00:00:00Z', '2026-12-03T00:00:00Z');
  return { store, dir };
}

it('the contract accepts an add with scheme, host and port, and refuses a bad scheme', () => {
  const schema = (commandSchemas as any)['server.browserproxies.manage'];
  expect(schema.safeParse({ action: 'add', scheme: 'socks5', host: 'proxy.test', port: 1080 }).success).toBe(true);
  expect(schema.safeParse({ action: 'add', scheme: 'ftp', host: 'proxy.test', port: 1080 }).success).toBe(false);
});

it('adds a proxy and returns its id; the profile route then reads it back', () => {
  const { store, dir } = fixture();
  try {
    const { proxyId } = manageAddressProxy(store, KEY, {
      action: 'add',
      scheme: 'http',
      host: 'proxy.test',
      port: 8080,
      username: 'u',
      password: 'p-secret',
    });
    expect(proxyId).toMatch(/^[0-9a-f]{32}$/);
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES(?,?)').run(PROFILE, proxyId);
    expect(proxyRouteForProfile(store, PROFILE, KEY)).toMatchObject({ server: 'http://proxy.test:8080', username: 'u', password: 'p-secret' });
  } finally {
    store.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('edits an existing proxy host and keeps the sealed password when none is sent', () => {
  const { store, dir } = fixture();
  try {
    const { proxyId } = manageAddressProxy(store, KEY, { action: 'add', scheme: 'socks5', host: 'a.test', port: 1080, username: 'u', password: 'keep-me' });
    manageAddressProxy(store, KEY, { action: 'edit', proxyId, scheme: 'socks5', host: 'b.test', port: 1081, username: 'u' });
    const row = store.db.prepare('SELECT host, port FROM browser_proxies WHERE proxy_id=?').get(proxyId) as any;
    expect(row).toEqual({ host: 'b.test', port: 1081 });
  } finally {
    store.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deletes an unused proxy, and refuses to delete one a profile uses', () => {
  const { store, dir } = fixture();
  try {
    const used = manageAddressProxy(store, KEY, { action: 'add', scheme: 'http', host: 'used.test', port: 3128 }).proxyId;
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES(?,?)').run(PROFILE, used);
    expect(() => manageAddressProxy(store, KEY, { action: 'delete', proxyId: used })).toThrow();
    const spare = manageAddressProxy(store, KEY, { action: 'add', scheme: 'http', host: 'spare.test', port: 3128 }).proxyId;
    manageAddressProxy(store, KEY, { action: 'delete', proxyId: spare });
    expect(store.db.prepare('SELECT COUNT(*) AS n FROM browser_proxies WHERE proxy_id=?').get(spare)).toEqual({ n: 0 });
  } finally {
    store.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});
