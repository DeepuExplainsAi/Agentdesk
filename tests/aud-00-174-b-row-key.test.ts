import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { proxyRouteForProfile } from '../server/browser-proxy-route';
import { saveAddressProxy } from '../server/browser-proxy-store';

// Spec file 00 row 174 (AUD-00-174): proxy credentials are encrypted host-side. The row key is the 32-byte secret
// master key (AES-256-GCM sealing), stable across opens, so a sealed password reads back after a restart.
const PROFILE = 'b'.repeat(32);

it('the row seal key is the 32-byte secret master key and is the same on every open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-rowkey-'));
  try {
    const first = new Store(dir);
    const k1 = new Secrets(first).rowSealKey();
    expect(k1.length).toBe(32);
    first.close();
    const second = new Store(dir);
    const k2 = new Secrets(second).rowSealKey();
    expect(k2.equals(k1)).toBe(true);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a proxy password sealed with the secrets row key reads back through the profile route', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-rowkey-'));
  const store = new Store(dir);
  try {
    store.db
      .prepare(
        'INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES(?,?,?,?,?)',
      )
      .run(PROFILE, 'Work', 30, '2026-12-03T00:00:00Z', '2026-12-03T00:00:00Z');
    const key = new Secrets(store).rowSealKey();
    const id = saveAddressProxy(store, key, { scheme: 'socks5', host: 'proxy.example', port: 1080, username: 'u', password: 'hunter2' });
    const row = store.db.prepare('SELECT password_blob FROM browser_proxies WHERE proxy_id=?').get(id) as {
      password_blob: Buffer;
    };
    expect(row.password_blob.toString('utf8')).not.toContain('hunter2');
    store.db.prepare('INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES(?,?)').run(PROFILE, id);
    const route = proxyRouteForProfile(store, PROFILE, key);
    expect(route?.password).toBe('hunter2');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
