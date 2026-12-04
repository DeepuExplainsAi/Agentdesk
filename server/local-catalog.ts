import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { uid, type Core } from './core';
import { PublicError } from './public-error';
export function loadCatalog(bytes: string, expected: string) {
  if (createHash('sha256').update(bytes).digest('hex') !== expected.trim())
    throw new PublicError('Bundled catalog hash mismatch');
  return JSON.parse(bytes) as {
    id: string;
    version: number;
    kind: 'agent' | 'skill';
    name: string;
    content: string;
  }[];
}
export function registerLocalCatalog(core: Core) {
  const read = () =>
    loadCatalog(
      readFileSync(new URL('../config/catalog.json', import.meta.url), 'utf8'),
      readFileSync(new URL('../config/catalog.sha256', import.meta.url), 'utf8'),
    );
  core.handlers.set('catalog.list', () =>
    read().map((r) => ({ ...r, installed: core.store.get('catalogInstalls', r.id) })),
  );
  core.handlers.set('catalog.install', async ({ id }) => {
    const entry = read().find((r) => r.id === id);
    if (!entry) throw new PublicError('Unknown catalog item');
    const old = core.store.get<any>('catalogInstalls', id);
    if (old) {
      const row = core.require<any>(entry.kind === 'agent' ? 'agents' : 'skills', old.recordId);
      const content = entry.kind === 'agent' ? row.instructions : row.content;
      if (createHash('sha256').update(content).digest('hex') !== old.contentHash)
        throw new PublicError('Locally modified item; export it before updating');
    }
    const record =
      entry.kind === 'agent'
        ? await core.execute(old ? 'agent.update' : 'agent.create', {
            ...(old ? { id: old.recordId } : {}),
            name: entry.name,
            instructions: entry.content,
            provider: 'demo',
            model: 'demo-v1',
          })
        : await core.execute('skill.save', {
            ...(old
              ? { id: old.recordId, revision: core.require<any>('skills', old.recordId).revision }
              : {}),
            name: entry.name,
            description: 'Bundled local skill',
            content: entry.content,
            agentIds: [],
            enabled: true,
          });
    return core.store.put('catalogInstalls', {
      id,
      version: entry.version,
      kind: entry.kind,
      recordId: record.id,
      contentHash: createHash('sha256').update(entry.content).digest('hex'),
    });
  });
  core.handlers.set('catalog.uninstall', async ({ id }) => {
    const row = core.require<any>('catalogInstalls', id);
    const collection = row.kind === 'agent' ? 'agents' : 'skills';
    const item = core.require<any>(collection, row.recordId);
    if (
      createHash('sha256')
        .update(row.kind === 'agent' ? item.instructions : item.content)
        .digest('hex') !== row.contentHash
    )
      throw new PublicError('Locally modified item; export before uninstalling');
    await core.execute(row.kind === 'agent' ? 'agent.delete' : 'skill.delete', {
      id: row.recordId,
    });
    core.store.remove('catalogInstalls', id);
    return { ok: true };
  });
}
