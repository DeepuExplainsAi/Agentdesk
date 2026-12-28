import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { createBrowserProfile, renameBrowserProfile, recolorBrowserProfile } from '../server/browser-profile-store';

// AUD-00-200-A: create, rename and recolour a browser profile (server.browserprofiles.manage). The colour is one of
// the accent hues the browser_profiles table allows; any other value is refused.
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-profile-store-'));
  return { dir, store: new Store(dir) };
}

it('creates a profile with a 32-hex id, a name and an allowed accent hue', () => {
  const { dir, store } = fixture();
  try {
    const id = createBrowserProfile(store, { name: 'Research', accentHue: 185 });
    expect(id).toMatch(/^[0-9a-f]{32}$/);
    const row = store.db.prepare('SELECT display_name, accent_hue FROM browser_profiles WHERE profile_id=?').get(id) as any;
    expect(row).toEqual({ display_name: 'Research', accent_hue: 185 });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('refuses an empty name and a hue outside the allowed set', () => {
  const { dir, store } = fixture();
  try {
    expect(() => createBrowserProfile(store, { name: '  ', accentHue: 30 })).toThrow();
    expect(() => createBrowserProfile(store, { name: 'X', accentHue: 31 })).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('renames and recolours an existing profile, and refuses an unknown profile', () => {
  const { dir, store } = fixture();
  try {
    const id = createBrowserProfile(store, { name: 'Old', accentHue: 30 });
    renameBrowserProfile(store, id, 'New');
    recolorBrowserProfile(store, id, 320);
    const row = store.db.prepare('SELECT display_name, accent_hue FROM browser_profiles WHERE profile_id=?').get(id) as any;
    expect(row).toEqual({ display_name: 'New', accent_hue: 320 });
    expect(() => recolorBrowserProfile(store, 'b'.repeat(32), 30)).toThrow(/not found/);
    expect(() => recolorBrowserProfile(store, id, 99)).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
