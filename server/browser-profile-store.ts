// AUD-00-200-A: create, rename and recolour a browser profile row (browser_profiles, AUD-03-067).
// The accent hue must be one of the nine values the table allows.
import { randomBytes } from 'node:crypto';
import type { Store } from './db';

export const PROFILE_ACCENT_HUES = [0, 30, 55, 100, 150, 185, 215, 245, 280, 320] as const;

function checkName(name: string) {
  if (typeof name !== 'string' || name.trim().length === 0) throw new Error('Enter a profile name');
}

function checkHue(hue: number) {
  if (!(PROFILE_ACCENT_HUES as readonly number[]).includes(hue)) throw new Error('Choose one of the profile colours');
}

export function createBrowserProfile(store: Store, input: { name: string; accentHue: number }): string {
  checkName(input.name);
  checkHue(input.accentHue);
  const id = randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  store.db
    .prepare('INSERT INTO browser_profiles(profile_id, display_name, accent_hue, created_at, updated_at) VALUES(?,?,?,?,?)')
    .run(id, input.name.trim(), input.accentHue, now, now);
  return id;
}

function requireProfile(store: Store, profileId: string) {
  const row = store.db.prepare('SELECT profile_id FROM browser_profiles WHERE profile_id=?').get(profileId);
  if (!row) throw new Error('Profile not found');
}

export function renameBrowserProfile(store: Store, profileId: string, name: string): void {
  checkName(name);
  requireProfile(store, profileId);
  store.db
    .prepare('UPDATE browser_profiles SET display_name=?, updated_at=? WHERE profile_id=?')
    .run(name.trim(), new Date().toISOString(), profileId);
}

export function recolorBrowserProfile(store: Store, profileId: string, accentHue: number): void {
  checkHue(accentHue);
  requireProfile(store, profileId);
  store.db
    .prepare('UPDATE browser_profiles SET accent_hue=?, updated_at=? WHERE profile_id=?')
    .run(accentHue, new Date().toISOString(), profileId);
}
