// Spec file 02 (server.browserprofiles.manage), AUD-00-200-C: create, rename, recolour, and assign or clear a proxy.
// Delete (dependent agents move to the shared profile) and clear-data are not in this slice: the runtime keys named
// profiles by a hash of the name while the table uses random ids, so that mapping is a spec-owner decision.
import type { Store } from './db';
import type { Core } from './core';
import { createBrowserProfile, renameBrowserProfile, recolorBrowserProfile } from './browser-profile-store';
import { currentActor } from './request-context';
import { PublicError } from './public-error';

export type BrowserProfileInput =
  | { action: 'create'; name: string; accentHue: number }
  | { action: 'rename'; profileId: string; name: string }
  | { action: 'recolor'; profileId: string; accentHue: number }
  | { action: 'assign-proxy'; profileId: string; proxyId: string | null };

export function manageBrowserProfile(store: Store, input: BrowserProfileInput): { profileId?: string } {
  switch (input.action) {
    case 'create':
      return { profileId: createBrowserProfile(store, { name: input.name, accentHue: input.accentHue }) };
    case 'rename':
      renameBrowserProfile(store, input.profileId, input.name);
      return {};
    case 'recolor':
      recolorBrowserProfile(store, input.profileId, input.accentHue);
      return {};
    case 'assign-proxy': {
      const profile = store.db.prepare('SELECT profile_id FROM browser_profiles WHERE profile_id=?').get(input.profileId);
      if (!profile) throw new Error('Profile not found');
      if (input.proxyId === null) {
        store.db.prepare('DELETE FROM browser_profile_links WHERE profile_id=?').run(input.profileId);
        return {};
      }
      const proxy = store.db.prepare('SELECT proxy_id FROM browser_proxies WHERE proxy_id=?').get(input.proxyId);
      if (!proxy) throw new Error('Proxy not found');
      store.db
        .prepare(
          'INSERT INTO browser_profile_links(profile_id, proxy_id) VALUES(?,?) ON CONFLICT(profile_id) DO UPDATE SET proxy_id=excluded.proxy_id',
        )
        .run(input.profileId, input.proxyId);
      return {};
    }
  }
}

export function registerBrowserProfileManage(core: Core) {
  core.handlers.set('server.browserprofiles.manage', (raw: Record<string, unknown>) => {
    if (currentActor() && currentActor()!.role !== 'owner') throw new PublicError('Owner role required');
    try {
      return manageBrowserProfile(core.store, raw as BrowserProfileInput);
    } catch (error) {
      throw new PublicError((error as Error).message);
    }
  });
}
