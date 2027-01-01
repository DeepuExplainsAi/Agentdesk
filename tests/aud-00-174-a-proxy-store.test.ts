import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { proxyRouteForProfile } from '../server/browser-proxy-route';
import { saveAddressProxy, deleteAddressProxy } from '../server/browser-proxy-store';

// AUD-00-174-A: add, edit and delete an address proxy (http, https or socks5, host, port, optional credentials).
// The password is sealed in the row and reads back through proxyRouteForProfile. A proxy in use cannot be deleted.
const KEY = Buffer.alloc(32, 7);
const PROFILE = 'a'.repeat(32);

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-proxy-store-'));
  const store = new Store(dir);
  store.db
    .prepare(
      'INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES(?,?,?,?,?)',
    )
    .run(PROFILE, 'Work', 30, '2026-12-03T00:00:00Z', '2026-12-03T00:00:00Z');
  return { store, dir };
}

it('adds an address proxy, seals the password, and the profile route reads it back', () => {
  const { store, dir } = fixture();
  try {
    const id = saveAddressProxy(store, KEY, { scheme: 'socks5', host: 'proxy.test', port: 1080, username: 'u', password: 'p-secret' });
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    const raw = store.db.prepare('SELECT password_blob FROM browser_proxies WHERE proxy_id=?').get(id) as any;
    expect(Buffer.from(raw.password_blob).toString('utf8')).not.toContain('p-secret');
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES(?,?)').run(PROFILE, id);
    expect(proxyRouteForProfile(store, PROFILE, KEY)).toEqual({ server: 'socks5://proxy.test:1080', username: 'u', password: 'p-secret' });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses an invalid scheme, port, host, or a password without a username', () => {
  const { store, dir } = fixture();
  try {
    expect(() => saveAddressProxy(store, KEY, { scheme: 'ftp' as any, host: 'h', port: 1 })).toThrow();
    expect(() => saveAddressProxy(store, KEY, { scheme: 'http', host: 'h', port: 0 })).toThrow();
    expect(() => saveAddressProxy(store, KEY, { scheme: 'http', host: '', port: 80 })).toThrow();
    expect(() => saveAddressProxy(store, KEY, { scheme: 'http', host: 'h', port: 80, password: 'x' })).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('edits an existing proxy in place, and deletes it only when no profile uses it', () => {
  const { store, dir } = fixture();
  try {
    const id = saveAddressProxy(store, KEY, { scheme: 'http', host: 'old.test', port: 8080 });
    expect(saveAddressProxy(store, KEY, { proxyId: id, scheme: 'https', host: 'new.test', port: 443 })).toBe(id);
    expect((store.db.prepare('SELECT host, scheme FROM browser_proxies WHERE proxy_id=?').get(id) as any).host).toBe('new.test');
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES(?,?)').run(PROFILE, id);
    expect(() => deleteAddressProxy(store, id)).toThrow(/in use/);
    store.db.prepare('DELETE FROM browser_profile_links WHERE profile_id=?').run(PROFILE);
    deleteAddressProxy(store, id);
    expect(store.db.prepare('SELECT proxy_id FROM browser_proxies WHERE proxy_id=?').get(id)).toBeUndefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
