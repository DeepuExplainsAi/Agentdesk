import type { Core } from './core';
import { currentActor } from './request-context';
import { defaultShortcuts, shortcutErrors } from '../shared/user-behavior';
import { PublicError } from './public-error';
export function registerUserState(core: Core) {
  core.handlers.set('user.preferences', ({ value }) => {
    const id = currentActor()?.id || 'host-owner';
    const old = core.store.get<any>('userPreferences', id) || {
      id,
      shortcuts: defaultShortcuts,
      tabs: [],
      notifications: { rules: [] },
    };
    if (!value) return old;
    if (value.shortcuts) {
      const error = shortcutErrors({ ...defaultShortcuts, ...value.shortcuts });
      if (error) throw new PublicError(error);
    }
    return core.store.put('userPreferences', {
      ...old,
      ...value,
      shortcuts: { ...old.shortcuts, ...value.shortcuts },
      id,
    });
  });
}
