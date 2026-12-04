import { z } from 'zod';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import type { Core } from './core';
import { PublicError } from './public-error';
import { commandSchemas as commands } from '../shared/contracts';
import { safePath } from './safe-path';
import { skillDocument } from './knowledge';
const id = z.string().regex(/^[a-zA-Z0-9-]{1,120}$/),
  time = z.number().int().min(0),
  text = z.string().max(1000000);
const metadata = z.object({ id, createdAt: time.optional(), updatedAt: time.optional() });
const collectionCommands: Record<string, keyof typeof commands> = {
  agents: 'agent.create',
  channels: 'channel.save',
  threads: 'thread.create',
  routines: 'routine.save',
  memories: 'memory.save',
  skills: 'skill.save',
  workflows: 'workflow.create',
};
const collections = [
  'agents',
  'channels',
  'threads',
  'routines',
  'memories',
  'skills',
  'workflows',
  'folders',
] as const;
const checksum = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const messageSchema = z.object({
  id,
  conversationId: id,
  agentId: id.nullable(),
  role: z.enum(['user', 'assistant', 'system']),
  text,
  status: z.enum(['complete', 'stopped', 'error', 'streaming']),
  createdAt: time,
  pinned: z.boolean(),
  replyTo: id.optional(),
  deliveryId: id.optional(),
  provider: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  attachments: commands['message.send'].shape.attachments,
});
const deliverySchema = z.object({
  id,
  agentId: id,
  conversationId: id,
  clientMessageId: id,
  text: z.string().max(100000),
  status: z.enum(['queued', 'held', 'running', 'complete', 'stopped', 'error']),
  queueOrder: time,
  createdAt: time,
  lane: z.enum(['main', 'task', 'channel', 'messaging']),
  sender: id.optional(),
  provider: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  error: z.string().max(1000000).optional(),
  usage: z
    .object({
      promptTokens: z.number().min(0).optional(),
      completionTokens: z.number().min(0).optional(),
      cost: z.number().min(0).optional(),
      currency: z.literal('USD'),
    })
    .optional(),
});
export function workspaceBackup(core: Core) {
  const s = core.snapshot();
  const data: any = {};
  for (const key of collections) data[key] = key === 'folders' ? core.store.all('folders') : s[key];
  data.messages = s.messages;
  data.deliveries = s.deliveries;
  data.settings = s.settings;
  // Provider URLs/configuration can carry account information. Only assignments survive;
  // reconnect providers deliberately on the destination. No secrets/auth/cookies/invitations.
  return {
    format: 'agentdesk-backup',
    version: 2,
    data,
    sha256: checksum(data),
    notice:
      'Contains prompts, messages and embedded attachments. Treat as sensitive. Excludes provider credentials/configuration, vault, authentication, sessions, invitations, browser profiles, MCP commands and arbitrary host files. Queued work restores stopped; timers restore disabled.',
  };
}
export function restoreWorkspace(core: Core, raw: unknown) {
  const bundle = z
    .object({
      format: z.literal('agentdesk-backup'),
      version: z.literal(2),
      data: z.record(z.string(), z.unknown()),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      notice: z.string().optional(),
    })
    .strict()
    .parse(raw);
  if (JSON.stringify(bundle).length > 48000000 || checksum(bundle.data) !== bundle.sha256)
    throw new PublicError('Backup checksum mismatch or size limit exceeded');
  const expected = new Set<string>([...collections, 'messages', 'deliveries', 'settings']);
  if (
    Object.keys(bundle.data).some((k) => !expected.has(k)) ||
    Object.keys(bundle.data).length !== expected.size
  )
    throw new PublicError('Unsupported backup collection');
  if (
    collections.some((c) => core.store.all(c).length) ||
    core.snapshot().messages.length ||
    core.snapshot().deliveries.length
  )
    throw new PublicError('Restore requires an empty workspace. Use a new data directory.');
  const clean: any = {};
  for (const key of collections) {
    const rows = z.array(z.unknown()).max(30000).parse(bundle.data[key]);
    clean[key] = rows.map((raw: any) => {
      const meta = metadata.parse(raw);
      if (key === 'folders')
        return z
          .object({ id, name: z.string().min(1).max(80), order: z.number().finite() })
          .strict()
          .parse(raw);
      const schema = commands[collectionCommands[key]];
      const parsed: any = schema.parse(key === 'routines' ? { ...raw, startAt: raw.nextRun } : raw);
      if (key === 'agents') return { ...parsed, ...meta, status: 'idle' };
      if (key === 'channels' || key === 'threads')
        return { ...parsed, ...meta, archived: !!raw.archived };
      if (key === 'routines')
        return { ...parsed, ...meta, enabled: false, nextRun: time.parse(raw.nextRun) };
      if (key === 'skills')
        return { ...parsed, ...meta, revision: z.number().int().min(1).parse(raw.revision) };
      if (key === 'workflows')
        return {
          ...parsed,
          ...meta,
          revision: z.number().int().min(0).parse(raw.revision),
          paused: true,
        };
      return { ...parsed, ...meta };
    });
  }
  clean.messages = z
    .array(messageSchema)
    .max(100000)
    .parse(bundle.data.messages)
    .map((m) => ({ ...m, status: m.status === 'streaming' ? 'stopped' : m.status }));
  clean.deliveries = z
    .array(deliverySchema)
    .max(100000)
    .parse(bundle.data.deliveries)
    .map((d) => ({
      ...d,
      status: ['running', 'queued', 'held'].includes(d.status) ? 'stopped' : d.status,
    }));
  clean.settings = commands['settings.update'].strip().parse(bundle.data.settings);
  const agents = new Set(clean.agents.map((a: any) => a.id));
  const conversations = new Set(
    [...clean.agents, ...clean.channels, ...clean.threads].map((v: any) => v.id),
  );
  for (const key of collections) {
    const ids = new Set();
    for (const row of clean[key]) {
      if (ids.has(row.id)) throw new PublicError('Duplicate backup record');
      ids.add(row.id);
      if (row.agentId && !agents.has(row.agentId))
        throw new PublicError('Backup references missing agent');
      if (row.agentIds?.some((id: string) => !agents.has(id)))
        throw new PublicError('Backup references missing agent');
    }
  }
  for (const m of [...clean.messages, ...clean.deliveries])
    if (!conversations.has(m.conversationId) || (m.agentId && !agents.has(m.agentId)))
      throw new PublicError('Backup conversation reference invalid');
  // Preflight every managed destination. No archive path or arbitrary host file is trusted.
  const files: { path: string; content: string }[] = [];
  for (const skill of clean.skills)
    for (const agentId of skill.agentIds)
      for (const base of skill.enabled
        ? ['.agents/skills', '.claude/skills']
        : ['.agentdesk/skills-disabled'])
        files.push({
          path: safePath(core.store.dir, 'Agents', agentId, base, skill.name, 'SKILL.md'),
          content: skillDocument(skill),
        });
  for (const file of files) {
    safePath(core.store.dir, file.path);
    if (existsSync(file.path))
      throw new PublicError('Restore destination already has managed skill files');
  }
  core.store.transaction(() => {
    for (const key of collections) for (const row of clean[key]) core.store.put(key, row);
    for (const m of clean.messages) core.message(m);
    for (const d of clean.deliveries) core.delivery(d);
    core.store.put('settings', { ...clean.settings, id: 'preferences' });
  });
  // Database restoration is atomic; filesystem materialization is recoverable, not crash atomic.
  for (const file of files) {
    mkdirSync(file.path.slice(0, file.path.lastIndexOf('/')), { recursive: true, mode: 0o700 });
    writeFileSync(file.path, file.content, { mode: 0o600, flag: 'wx' });
  }
  core.changed();
  return { ok: true, agents: clean.agents.length, messages: clean.messages.length };
}
export function registerBackup(core: Core) {
  core.handlers.set('workspace.backup', () => workspaceBackup(core));
  core.handlers.set('workspace.restore', ({ backup }) => restoreWorkspace(core, backup));
}
