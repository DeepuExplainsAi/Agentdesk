import { parseCsv, previewVaultImport, rowsToVaultItems, type VaultColumnMap } from '../shared/vault-csv';
import { PublicError } from './public-error';
import { safePath } from './safe-path';
import {
  mkdirSync,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import type { Core } from './core';
import { uid } from './core';
import type { Secrets } from './secrets';
import type { Memory, Skill, VaultItem } from '../shared/types';
import { assertMemoryCapacity } from './memory-caps';
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
export const skillDocument = (s: Skill) =>
  `---\nname: ${JSON.stringify(s.name)}\ndescription: ${JSON.stringify(s.description)}\n---\n\n${s.content}\n`;
export function registerKnowledge(core: Core, secrets: Secrets) {
  core.handlers.set('memory.save', (input) => {
    core.require('agents', input.agentId);
    if (!input.id) assertMemoryCapacity(core.store, input.agentId);
    if (input.id) {
      const old = core.require<Memory>('memories', input.id);
      if (old.agentId !== input.agentId) throw new PublicError('Memory belongs to another agent');
    }
    return core.store.put('memories', {
      ...input,
      source: input.source || (input.id ? core.require<any>('memories', input.id).source : 'added'),
      id: input.id || uid('memory'),
      createdAt: input.id ? core.require<Memory>('memories', input.id).createdAt : Date.now(),
    });
  });
  core.handlers.set('memory.delete', ({ id }) => {
    const row = core.require<any>('memories', id);
    core.store.put('deletedMemories', { ...row, deletedAt: Date.now() });
    core.store.remove('memories', id);
    return { ok: true };
  });
  core.handlers.set('memory.restore', ({ id }) => {
    const row = core.require<any>('deletedMemories', id);
    core.require('agents', row.agentId);
    if (Date.now() - row.deletedAt > 300000) throw new PublicError('Undo expired');
    const { deletedAt, ...restored } = row;
    core.store.put('memories', restored);
    core.store.remove('deletedMemories', id);
    return restored;
  });
  core.handlers.set('memory.clear', ({ agentId }) => {
    core.require('agents', agentId);
    for (const m of core.store.all<Memory>('memories'))
      if (m.agentId === agentId) core.store.remove('memories', m.id);
    return { ok: true };
  });
  const sync = (old: Skill | undefined, next: Skill | undefined) => {
    const ids = new Set([...(old?.agentIds || []), ...(next?.agentIds || [])]);
    const operations: { path: string; content?: string }[] = [];
    for (const agentId of ids) {
      core.require('agents', agentId);
      const skills = core.store
        .all<Skill>('skills')
        .filter((s) => s.id !== old?.id && s.agentIds.includes(agentId));
      // 0.96.7 delta: up to 256 skills per agent.
      if (next?.agentIds.includes(agentId) && skills.length >= 256)
        throw new PublicError('An agent can have up to 256 skills');
      for (const base of ['.agents/skills', '.claude/skills', '.agentdesk/skills-disabled']) {
        if (old) {
          const path = safePath(core.store.dir, 'Agents', agentId, base, old.name, 'SKILL.md');
          if (existsSync(path)) {
            if (hash(readFileSync(path, 'utf8')) !== hash(skillDocument(old)))
              throw new PublicError(
                'Skill was modified in the workspace. Preserve your changes before replacing it.',
              );
            operations.push({ path });
          }
        }
        if (
          next?.agentIds.includes(agentId) &&
          ((next.enabled && base !== '.agentdesk/skills-disabled') ||
            (!next.enabled && base === '.agentdesk/skills-disabled'))
        ) {
          const path = safePath(core.store.dir, 'Agents', agentId, base, next.name, 'SKILL.md');
          if (
            existsSync(path) &&
            path !== safePath(core.store.dir, 'Agents', agentId, base, old?.name || '', 'SKILL.md')
          )
            throw new PublicError('A workspace skill already uses this name');
          operations.push({ path, content: skillDocument(next) });
        }
      }
    }
    // Validate every destination, temp file and lock before any write or unlink.
    for (const op of operations) {
      safePath(core.store.dir, op.path);
      safePath(core.store.dir, op.path + '.partial');
    }
    for (const agentId of ids) {
      safePath(core.store.dir, 'Agents', agentId, '.agentdesk', 'skills-lock.json');
      safePath(core.store.dir, 'Agents', agentId, '.agentdesk', 'skills-lock.json.partial');
    }
    for (const op of operations) {
      if (op.content === undefined) {
        if (existsSync(op.path)) unlinkSync(op.path);
      } else {
        const folder = op.path.slice(0, op.path.lastIndexOf('/'));
        mkdirSync(folder, { recursive: true, mode: 0o700 });
        writeFileSync(op.path + '.partial', op.content, { mode: 0o600 });
        renameSync(op.path + '.partial', op.path);
      }
    }
    for (const agentId of ids) {
      const rows = core.store
        .all<Skill>('skills')
        .filter((s) => s.id !== old?.id && s.agentIds.includes(agentId));
      if (next?.agentIds.includes(agentId)) rows.push(next);
      const folder = safePath(core.store.dir, 'Agents', agentId, '.agentdesk');
      mkdirSync(folder, { recursive: true, mode: 0o700 });
      const path = join(folder, 'skills-lock.json');
      writeFileSync(
        path + '.partial',
        JSON.stringify(
          {
            version: 1,
            skills: rows.map((s) => ({
              id: s.id,
              name: s.name,
              revision: s.revision,
              enabled: s.enabled,
              sha256: hash(skillDocument(s)),
            })),
          },
          null,
          2,
        ),
        { mode: 0o600 },
      );
      renameSync(path + '.partial', path);
    }
  };
  core.handlers.set('skill.save', (input) => {
    const old = input.id ? core.require<Skill>('skills', input.id) : undefined;
    if (core.store.all<Skill>('skills').some((s) => s.name === input.name && s.id !== old?.id))
      throw new PublicError('A library skill already uses this name');
    const next: Skill = {
      ...input,
      id: old?.id || uid('skill'),
      revision: (old?.revision || 0) + 1,
    };
    const folder = safePath(core.store.dir, 'local-skills', next.id, String(next.revision));
    safePath(core.store.dir, folder, 'SKILL.md');
    sync(old, next);
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    writeFileSync(join(folder, 'SKILL.md'), skillDocument(next), { mode: 0o600, flag: 'wx' });
    return core.store.put('skills', next);
  });
  core.handlers.set('skill.delete', ({ id }) => {
    const old = core.require<Skill>('skills', id);
    sync(old, undefined);
    core.store.remove('skills', id);
    return { ok: true };
  });
  // Spec file 00, row 163: bulk CSV ingestion. preview returns the first rows without secrets; otherwise
  // every row with a password is saved through vault.save.
  // Spec file 00, row 164: an agent may use a vault entry only with an explicit grant.
  core.handlers.set('vault.grant', ({ vaultId, agentId, granted }) => {
    core.require('vaultMetadata', vaultId);
    core.require('agents', agentId);
    const key = vaultId + ':' + agentId;
    if (granted) core.store.put('vaultGrants', { id: key, vaultId, agentId, createdAt: Date.now() });
    else core.store.remove('vaultGrants', key);
    return { vaultId, agentId, granted };
  });
  // Spec file 00, row 164: an agent asks for a secret; the owner decides once. Approval grants access.
  core.handlers.set('vault.requestStepUp', ({ vaultId, agentId }) => {
    core.require('vaultMetadata', vaultId);
    core.require('agents', agentId);
    const request = {
      id: uid('vaultreq'),
      vaultId,
      agentId,
      status: 'pending',
      createdAt: Date.now(),
    };
    return core.store.put('vaultRequests', request);
  });
  core.handlers.set('vault.decideRequest', async ({ id: requestId, approve }) => {
    const request = core.require<any>('vaultRequests', requestId);
    if (request.status !== 'pending') throw new PublicError('This request was already decided');
    // Record the decision before the grant await, so a second decision cannot pass the check.
    const decided = core.store.put('vaultRequests', {
      ...request,
      status: approve ? 'approved' : 'denied',
      decidedAt: Date.now(),
    });
    if (approve)
      await core.execute('vault.grant', {
        vaultId: request.vaultId,
        agentId: request.agentId,
        granted: true,
      });
    return decided;
  });
  core.handlers.set('vault.importCsv', async (input) => {
    const rows = parseCsv(input.text);
    const [headers, ...body] = rows;
    if (!headers) throw new PublicError('The CSV has no header row');
    const map = input.mapping as VaultColumnMap;
    if (map.secret >= headers.length) throw new PublicError('The password column is not in the file');
    if (input.preview) return { preview: previewVaultImport(body, map), total: body.length };
    const { items, skipped } = rowsToVaultItems(body, map);
    let imported = 0;
    for (const item of items) {
      await core.execute('vault.save', item);
      imported++;
    }
    return { imported, skipped };
  });
  core.handlers.set('vault.save', (input) => {
    const old = input.id ? core.require<VaultItem>('vaultMetadata', input.id) : undefined;
    const id = old?.id || uid('vault');
    if (!old && !input.secret) throw new PublicError('Add a value to store securely');
    const item: VaultItem = {
      id,
      name: input.name,
      kind: input.kind,
      username: input.username,
      website: input.website,
      createdAt: old?.createdAt || Date.now(),
    };
    core.store.transaction(() => {
      const previous = JSON.parse(secrets.get(id) || '{}');
      secrets.set(
        id,
        JSON.stringify({
          secret: input.secret || previous.secret || '',
          notes: input.notes ?? previous.notes ?? '',
        }),
      );
      core.store.put('vaultMetadata', item);
    });
    return item;
  });
  core.handlers.set('vault.delete', ({ id }) => {
    core.require('vaultMetadata', id);
    core.store.transaction(() => {
      core.store.remove('vaultMetadata', id);
      secrets.remove(id);
    });
    return { ok: true };
  });
}

/** True only when the agent has an explicit grant for this vault entry. */
export function agentCanUseVault(core: Core, agentId: string, vaultId: string): boolean {
  return !!core.store.get('vaultGrants', vaultId + ':' + agentId);
}
