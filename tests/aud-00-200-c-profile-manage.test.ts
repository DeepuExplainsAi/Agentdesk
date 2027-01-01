import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { manageBrowserProfile } from '../server/browser-profile-manage';
import { saveAddressProxy } from '../server/browser-proxy-store';
import { proxyRouteForProfile } from '../server/browser-proxy-route';
import { commandSchemas } from '../shared/contracts';

// AUD-00-200-C: server.browserprofiles.manage create, rename, recolour and assign or clear a proxy. Delete and the
// clear-data action are a later clause (dependent agents and partition clearing).
const KEY = Buffer.alloc(32, 5);

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-profile-manage-'));
  return { store: new Store(dir), dir };
}

it('the contract accepts create with a name and a colour, and refuses an unknown action', () => {
  const schema = (commandSchemas as any)['server.browserprofiles.manage'];
  expect(schema.safeParse({ action: 'create', name: 'Work', accentHue: 30 }).success).toBe(true);
  expect(schema.safeParse({ action: 'explode' }).success).toBe(false);
});

it('creates, renames and recolours a profile', () => {
  const { store, dir } = fixture();
  try {
    const { profileId } = manageBrowserProfile(store, { action: 'create', name: 'Work', accentHue: 30 }) as { profileId: string };
    expect(profileId).toMatch(/^[0-9a-f]{32}$/);
    manageBrowserProfile(store, { action: 'rename', profileId, name: 'Office' });
    manageBrowserProfile(store, { action: 'recolor', profileId, accentHue: 280 });
    expect(store.db.prepare('SELECT display_name, accent_hue FROM browser_profiles WHERE profile_id=?').get(profileId)).toEqual({
      display_name: 'Office',
      accent_hue: 280,
    });
  } finally {
    store.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('assigns a proxy to a profile, the profile route reads it, and clearing removes it', () => {
  const { store, dir } = fixture();
  try {
    const { profileId } = manageBrowserProfile(store, { action: 'create', name: 'Lab', accentHue: 100 }) as { profileId: string };
    const proxyId = saveAddressProxy(store, KEY, { scheme: 'http', host: 'proxy.test', port: 3128 });
    manageBrowserProfile(store, { action: 'assign-proxy', profileId, proxyId });
    expect(proxyRouteForProfile(store, profileId, KEY)).toMatchObject({ server: 'http://proxy.test:3128' });
    manageBrowserProfile(store, { action: 'assign-proxy', profileId, proxyId: null });
    expect(proxyRouteForProfile(store, profileId, KEY)).toBeNull();
  } finally {
    store.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses a colour outside the nine profile colours, and a proxy that does not exist', () => {
  const { store, dir } = fixture();
  try {
    const { profileId } = manageBrowserProfile(store, { action: 'create', name: 'Bad', accentHue: 30 }) as { profileId: string };
    expect(() => manageBrowserProfile(store, { action: 'recolor', profileId, accentHue: 31 })).toThrow();
    expect(() => manageBrowserProfile(store, { action: 'assign-proxy', profileId, proxyId: 'f'.repeat(32) })).toThrow();
  } finally {
    store.close?.();
    rmSync(dir, { recursive: true, force: true });
  }
});
