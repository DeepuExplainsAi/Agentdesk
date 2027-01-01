import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row 129 (AUD-03-067), slice A: the three browser tables. Profiles (32-character hex id, display name,
// accent hue from the fixed list, timestamps). Proxies (32-character hex id, kind address or computer, scheme socks5/http/
// https, host 1..255, port 1..65535, username, encrypted password blob, member id unique for computer relays; address and
// computer fields never mix; a password needs a username). Links (profile id as the primary key, bound to one proxy).
// Deleting a profile or a proxy purges its binding.
const HEX32 = 'a'.repeat(32);
const HEX32B = 'b'.repeat(32);
const HEX32C = 'c'.repeat(32);

const fresh = () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-067a-'));
  return { dir, store: new Store(dir) };
};
const profile = (store: Store, id = HEX32, hue = 215) =>
  store.db
    .prepare('INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES (?,?,?,?,?)')
    .run(id, 'Work', hue, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
const address = (store: Store, id = HEX32B, extra: Record<string, unknown> = {}) => {
  const o = { kind: 'address', scheme: 'socks5', host: 'proxy.example.test', port: 1080, username: null, password: null, member: null, ...extra };
  return store.db
    .prepare('INSERT INTO browser_proxies(proxy_id, kind, scheme, host, port, username, password_blob, member_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(id, o.kind, o.scheme, o.host, o.port, o.username, o.password, o.member, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
};
const refused = (fn: () => unknown) => expect(fn).toThrow();

it('a profile id must be 32 hex characters and the accent hue must be on the fixed list', () => {
  const { dir, store } = fresh();
  try {
    refused(() => profile(store, 'short'));
    refused(() => profile(store, 'G'.repeat(32)));
    refused(() => profile(store, HEX32, 31));
    expect(() => profile(store, HEX32, 320)).not.toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an address proxy needs scheme, host and port, and takes no member id; a scheme outside the list is refused', () => {
  const { dir, store } = fresh();
  try {
    refused(() => address(store, HEX32B, { scheme: 'ftp' }));
    refused(() => address(store, HEX32B, { port: 0 }));
    refused(() => address(store, HEX32B, { port: 65536 }));
    refused(() => address(store, HEX32B, { host: '' }));
    refused(() => address(store, HEX32B, { member: 'm1' }));
    expect(() => address(store)).not.toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a computer relay takes a member id and no address fields; member ids are unique among relays', () => {
  const { dir, store } = fresh();
  try {
    const relay = (id: string, member: string | null, host: string | null) =>
      store.db
        .prepare('INSERT INTO browser_proxies(proxy_id, kind, scheme, host, port, username, password_blob, member_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(id, 'computer', null, host, null, null, null, member, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
    refused(() => relay(HEX32B, null, null));
    refused(() => relay(HEX32B, 'm1', 'proxy.example.test'));
    expect(() => relay(HEX32B, 'm1', null)).not.toThrow();
    refused(() => relay(HEX32C, 'm1', null));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a password needs a username, and a link ties one profile to one proxy', () => {
  const { dir, store } = fresh();
  try {
    refused(() => address(store, HEX32B, { password: Buffer.from('sealed') }));
    expect(() => address(store, HEX32B, { username: 'u', password: Buffer.from('sealed') })).not.toThrow();
    profile(store);
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES (?,?)').run(HEX32, HEX32B);
    refused(() => store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES (?,?)').run(HEX32, HEX32B));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('deleting a proxy or a profile purges its binding', () => {
  const { dir, store } = fresh();
  try {
    const links = () => (store.db.prepare('SELECT COUNT(*) AS n FROM browser_profile_links').get() as { n: number }).n;
    profile(store);
    address(store);
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES (?,?)').run(HEX32, HEX32B);
    expect(links()).toBe(1);
    store.db.prepare('DELETE FROM browser_proxies WHERE proxy_id=?').run(HEX32B);
    expect(links()).toBe(0);
    address(store);
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES (?,?)').run(HEX32, HEX32B);
    store.db.prepare('DELETE FROM browser_profiles WHERE profile_id=?').run(HEX32);
    expect(links()).toBe(0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database (version 33) gains the three browser tables on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-067-old-'));
  let store = new Store(dir);
  store.db.exec(
    'DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35);',
  );
  store.close();
  store = new Store(dir);
  try {
    const names = (store.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(['browser_profiles', 'browser_proxies', 'browser_profile_links']));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=34').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
