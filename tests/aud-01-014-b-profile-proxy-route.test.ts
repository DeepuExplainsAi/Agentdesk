import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { sealRow } from '../server/row-seal';
import { proxyRouteForProfile } from '../server/browser-proxy-route';

// Spec file 01 row 42 (AUD-01-014), slice B: a named profile's proxy routing rule comes from its link to an address proxy in
// the browser tables (AUD-03-067). The password is stored sealed (row seal, bound to table and proxy id) and is opened only
// to build the route. Computer relays are not address routes and yield no route here.
const KEY = Buffer.alloc(32, 7);
const PROFILE = 'a'.repeat(32);
const PROXY = 'b'.repeat(32);
const RELAY = 'c'.repeat(32);
const NOW = '2026-01-01T00:00:00Z';

const setup = (dir: string) => {
  const store = new Store(dir);
  return store;
};

it('a profile with no link has no proxy route', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-014b-'));
  const store = setup(dir);
  try {
    store.db.prepare('INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES (?,?,?,?,?)').run(PROFILE, 'Work', 215, NOW, NOW);
    expect(proxyRouteForProfile(store, PROFILE, KEY)).toBeNull();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a linked address proxy gives a route with its scheme, host and port; the password is opened from its sealed form', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-014b-'));
  const store = setup(dir);
  try {
    store.db.prepare('INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES (?,?,?,?,?)').run(PROFILE, 'Work', 215, NOW, NOW);
    const sealed = sealRow(KEY, 'browser_proxies', PROXY, 'hunter2');
    store.db.prepare('INSERT INTO browser_proxies(proxy_id, kind, scheme, host, port, username, password_blob, member_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(PROXY, 'address', 'socks5', 'proxy.example.test', 1080, 'ada', Buffer.from(sealed), null, NOW, NOW);
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES (?,?)').run(PROFILE, PROXY);
    expect(proxyRouteForProfile(store, PROFILE, KEY)).toEqual({
      server: 'socks5://proxy.example.test:1080',
      username: 'ada',
      password: 'hunter2',
    });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a computer relay link yields no address route; a wrong key refuses to open the password', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-014b-'));
  const store = setup(dir);
  try {
    store.db.prepare('INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES (?,?,?,?,?)').run(PROFILE, 'Work', 215, NOW, NOW);
    store.db.prepare('INSERT INTO browser_proxies(proxy_id, kind, scheme, host, port, username, password_blob, member_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(RELAY, 'computer', null, null, null, null, null, 'member-1', NOW, NOW);
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES (?,?)').run(PROFILE, RELAY);
    expect(proxyRouteForProfile(store, PROFILE, KEY)).toBeNull();
    store.db.prepare('INSERT INTO browser_proxies(proxy_id, kind, scheme, host, port, username, password_blob, member_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(PROXY, 'address', 'http', 'h.example.test', 8080, 'ada', Buffer.from(sealRow(KEY, 'browser_proxies', PROXY, 'pw')), null, NOW, NOW);
    store.db.prepare('UPDATE browser_profile_links SET proxy_id=? WHERE profile_id=?').run(PROXY, PROFILE);
    expect(() => proxyRouteForProfile(store, PROFILE, Buffer.alloc(32, 9))).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
