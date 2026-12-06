import type { Core } from './core';
import { uid } from './core';
import { PublicError } from './public-error';
export function registerOrganization(core: Core) {
  core.handlers.set('folder.save', ({ id, name }) => {
    const old = id ? core.require<any>('folders', id) : undefined;
    if (core.store.all<any>('folders').some((f) => f.name === name && f.id !== id))
      throw new PublicError('Folder name already exists');
    return core.store.put('folders', {
      id: old?.id || uid('folder'),
      name,
      order: old?.order || Date.now(),
    });
  });
  core.handlers.set('folder.delete', ({ id }) => {
    core.require('folders', id);
    core.store.transaction(() => {
      for (const collection of ['agents', 'channels'])
        for (const row of core.store.all<any>(collection))
          if (row.folder === id) core.store.put(collection, { ...row, folder: '' });
      core.store.remove('folders', id);
    });
    return { ok: true };
  });
  core.handlers.set('item.move', ({ id, kind, folder }) => {
    if (folder) core.require('folders', folder);
    const row = core.require<any>(kind, id);
    return core.store.put(kind, { ...row, folder });
  });
  core.handlers.set('item.reorder', ({ kind, ids }) => {
    const rows = core.store.all<any>(kind);
    if (
      new Set(ids).size !== ids.length ||
      ids.length !== rows.length ||
      rows.some((row) => !ids.includes(row.id))
    )
      throw new PublicError('Reorder must include every item exactly once');
    core.store.transaction(() => {
      ids.forEach((id: string, order: number) =>
        core.store.put(kind, { ...core.require<any>(kind, id), order }),
      );
    });
    return { ok: true };
  });
}
