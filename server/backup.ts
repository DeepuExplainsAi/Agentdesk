import { validateWorkspaceDefaults } from './settings';
import { depthBackupSchemas } from './backup-depth';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { statSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Core } from './core';
import { PublicError } from './public-error';
import { validateGraph } from './workflows';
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
  'versions',
  'runs',
  'steering',
  'installations',
  'workflowTriggers',
  ...Object.keys(depthBackupSchemas),
] as const;
const checksum = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const messageSchema = z.object({
  id,
  fromAgentId: id.optional(),
  conversationId: id,
  agentId: id.nullable(),
  role: z.enum(['user', 'assistant', 'system']),
  text,
  status: z.enum(['complete', 'stopped', 'error', 'streaming']),
  createdAt: time,
  pinned: z.boolean(),
  deletedAt: time.optional(),
  reaction: z.enum(['', 'like', 'heart', 'idea']).optional(),
  replyTo: id.optional(),
  deliveryId: id.optional(),
  errorReason: z.enum(['rate_limited', 'auth', 'unavailable', 'model_not_found', 'other']).optional(),
  errorProvider: z.string().max(200).optional(),
  reasoning: z.string().max(4000000).optional(),
  errorLimit: z.enum(['rate', 'usage']).optional(),
  provider: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  attachments: commands['message.send'].shape.attachments,
});
const deliverySchema = z.object({
  id,
  noTools: z.boolean().optional(),
  continuationOf: id.optional(),
  resumedBy: id.optional(),
  parentDeliveryId: id.optional(),
  summaryFor: id.optional(),
  summarySources: z.array(id).max(4).optional(),
  summaryRevision: z.number().int().min(1).max(10000).optional(),
  delegationPath: z.array(id).min(1).max(4).optional(),
  repliesPaused: z.boolean().optional(),
  replyError: z.string().max(1000000).optional(),
  agentId: id,
  conversationId: id,
  clientMessageId: id,
  text: z.string().max(100000),
  status: z.enum(['queued', 'held', 'running', 'complete', 'stopped', 'error']),
  queueOrder: time,
  createdAt: time,
  lane: z.enum(['main', 'task', 'channel', 'messaging']),
  sender: id.optional(),
  routineId: id.optional(),
  suppressNotification: z.boolean().optional(),
  provider: z.string().max(120).optional(),
  model: z.string().max(120).optional(),
  error: z.string().max(1000000).optional(),
  usage: z
    .object({
      promptTokens: z.number().min(0).optional(),
      completionTokens: z.number().min(0).optional(),
      cost: z.number().min(0).optional(),
      cachedInputTokens: z.number().min(0).optional(),
      cacheCreationTokens: z.number().min(0).optional(),
      promptComplete: z.boolean().optional(),
      completionComplete: z.boolean().optional(),
      cacheReadComplete: z.boolean().optional(),
      cacheCreationComplete: z.boolean().optional(),
      currency: z.literal('USD'),
    })
    .optional(),
});
const validFileFolder = (id: string, attachments: Map<string, number>) => {
  const match = /^(.*)-([0-4])$/.exec(id);
  return !!match && Number(match[2]) < (attachments.get(match[1]) || 0);
};
export function workspaceBackup(core: Core) {
  const s = core.snapshot();
  const data: any = {};
  for (const key of collections)
    data[key] = [
      'folders',
      'versions',
      'runs',
      'steering',
      'installations',
      'workflowTriggers',
    ].includes(key)
      ? core.store.all(key)
      : (s as any)[key] || core.store.all(key);
  data.workflowTriggers = data.workflowTriggers.map(({ secretHash, ...row }: any) => ({
    ...row,
    enabled: false,
  }));
  data.routineOptions = data.routineOptions.map(({ secretHash, ...row }: any) => row);
  const routineIds = new Set(data.routines.map((row: { id: string }) => row.id));
  data.routineResults = data.routineResults.filter((row: { id: string }) => routineIds.has(row.id));
  const attachmentCounts = new Map(
    s.messages.map((message) => [message.id, message.attachments?.length || 0]),
  );
  // Metadata for already-purged attachments is not part of a portable backup.
  data.fileFolders = data.fileFolders.filter((row: { id: string }) =>
    validFileFolder(row.id, attachmentCounts),
  );
  data.messages = s.messages;
  data.deliveries = s.deliveries;
  data.settings = s.settings;
  // Provider URLs/configuration can carry account information. Only assignments survive;
  // reconnect providers deliberately on the destination. No secrets/auth/cookies/invitations.
  return {
    format: 'agentdesk-backup',
    version: 3,
    data,
    sha256: checksum(data),
    notice:
      'Contains prompts, messages and embedded attachments. Treat as sensitive. Excludes provider credentials/configuration, vault, authentication, sessions, invitations, browser profiles, MCP commands/accounts, child-runner definitions/sessions, mail connection credentials and arbitrary host files. Includes local customer records and mail content. Queued work restores stopped; timers restore disabled.',
  };
}
export function restoreWorkspace(core: Core, raw: unknown, previewOnly = false) {
  const bundle = z
    .object({
      format: z.literal('agentdesk-backup'),
      version: z.union([z.literal(2), z.literal(3)]),
      data: z.record(z.string(), z.unknown()),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      notice: z.string().optional(),
    })
    .strict()
    .parse(raw);
  if (JSON.stringify(bundle).length > 48000000 || checksum(bundle.data) !== bundle.sha256)
    throw new PublicError('Backup checksum mismatch or size limit exceeded');
  if (bundle.version === 2)
    for (const key of Object.keys(depthBackupSchemas)) bundle.data[key] ??= [];
  // Additive v3 migration: older checksummed backups predate structured questions.
  bundle.data.questions ??= [];
  bundle.data.browserLessons ??= [];
  bundle.data.sideQuestions ??= [];
  bundle.data.fileFolders ??= [];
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
      const extraSchema = depthBackupSchemas[key as keyof typeof depthBackupSchemas];
      if (extraSchema) return extraSchema.parse(raw);
      const meta = metadata.parse(raw);
      if (key === 'folders')
        return z
          .object({ id, name: z.string().min(1).max(80), order: z.number().finite() })
          .strict()
          .parse(raw);
      const graphSchema = commands['workflow.create'].shape.graph.unwrap();
      if (key === 'workflowTriggers')
        return z
          .object({
            id,
            workflowId: id,
            kind: z.enum(['schedule', 'webhook', 'email', 'chat', 'repository']),
            enabled: z.literal(false),
            cron: z.string().max(200),
            timezone: z.string().max(120),
            nextRun: time.optional(),
            match: z
              .object({
                sender: z.string().max(200).optional(),
                channel: z.string().max(200).optional(),
                repository: z.string().max(200).optional(),
                branch: z.string().max(200).optional(),
              })
              .strict()
              .optional(),
          })
          .parse({ ...raw, enabled: false });
      if (key === 'versions')
        return z
          .object({
            id,
            workflowId: id,
            revision: z.number().int().min(0),
            kind: z.string().max(80),
            graph: graphSchema,
            createdAt: time,
          })
          .parse(raw);
      if (key === 'runs') {
        const run = z
          .object({
            id,
            workflowId: id,
            graph: z.unknown().transform((value) => {
              const parts = z
                .object({
                  nodes: z.array(z.unknown()).max(300),
                  edges: z.array(z.unknown()).max(1000),
                })
                .parse(value);
              const result: { nodes: any[]; edges: any[] } = { nodes: [], edges: [] };
              for (let i = 0; i < Math.max(parts.nodes.length, parts.edges.length, 1); i += 100) {
                const chunk = graphSchema.parse({
                  nodes: parts.nodes.slice(i, i + 100),
                  edges: parts.edges.slice(i, i + 100),
                });
                result.nodes.push(...chunk.nodes);
                result.edges.push(...chunk.edges);
              }
              return result;
            }),
            status: z.enum(['running', 'approval', 'done', 'failed', 'stopped']),
            steps: z
              .array(
                z.object({
                  nodeId: id,
                  status: z.enum(['running', 'done', 'approval', 'failed', 'skipped', 'stopped']),
                  output: text,
                  input: text.optional(),
                  deliveryId: id.optional(),
                  branch: z.enum(['yes', 'no']).optional(),
                }),
              )
              .max(300),
            createdAt: time,
            error: text.optional(),
            requestId: id.optional(),
            targetNodeId: id.optional(),
            initialInput: z.string().max(100000).optional(),
            sourceGraphDigest: z
              .string()
              .regex(/^[a-f0-9]{64}$/)
              .optional(),
          })
          .parse(raw);
        if (
          run.targetNodeId &&
          (run.graph.nodes.length !== 1 ||
            run.graph.nodes[0].id !== run.targetNodeId ||
            run.graph.edges.length)
        )
          throw new PublicError('Backup step scope is invalid');
        if (!run.targetNodeId && run.initialInput !== undefined)
          throw new PublicError('Backup step input has no scope');
        return {
          ...run,
          status: ['running', 'approval'].includes(run.status) ? 'stopped' : run.status,
        };
      }
      if (key === 'steering')
        return z
          .object({
            id,
            agentId: id,
            conversationId: id,
            text: z.string().max(4000),
            createdAt: time,
          })
          .parse(raw);
      if (key === 'installations')
        return z.object({ id, agentId: id.optional(), skillId: id.optional() }).parse(raw);
      const schema = commands[collectionCommands[key]];
      const parsed: any = schema.parse(key === 'routines' ? { ...raw, startAt: raw.nextRun } : raw);
      if (key === 'agents')
        return {
          ...parsed,
          ...meta,
          // Older backups omitted this field; do not expand their history budget on restore.
          contextWindow: raw.contextWindow === undefined ? 16000 : parsed.contextWindow,
          status: 'idle',
          order: z.number().finite().optional().parse(raw.order),
        };
      if (key === 'channels' || key === 'threads')
        return {
          ...parsed,
          ...meta,
          archived: !!raw.archived,
          folder: z.string().max(120).optional().parse(raw.folder),
          order: z.number().finite().optional().parse(raw.order),
        };
      if (key === 'routines')
        return { ...parsed, ...meta, enabled: false, nextRun: time.parse(raw.nextRun) };
      if (key === 'skills')
        return { ...parsed, ...meta, revision: z.number().int().min(1).parse(raw.revision) };
      if (key === 'workflows') {
        validateGraph(parsed.graph || { nodes: [], edges: [] });
        return {
          ...parsed,
          ...meta,
          revision: z.number().int().min(0).parse(raw.revision),
          paused: true,
          folder: z.string().max(80).optional().parse(raw.folder),
        };
      }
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
  // Restoring history must not synthesize a new provider turn by itself.
  for (const source of clean.deliveries)
    if (
      clean.deliveries.some(
        (row: { parentDeliveryId?: string }) => row.parentDeliveryId === source.id,
      )
    )
      source.repliesPaused = true;
  const byDelivery = new Map<string, import('../shared/types').Delivery>(
    clean.deliveries.map((row: import('../shared/types').Delivery) => [row.id, row]),
  );
  const routineIds = new Set(clean.routines.map((row: { id: string }) => row.id));
  // Historical exports may contain results for routines deleted with their agent.
  clean.routineResults = clean.routineResults.filter((row: { id: string }) =>
    routineIds.has(row.id),
  );
  // Deleting a former routine owner can remove its delivery while retaining the result.
  for (const result of clean.routineResults)
    if (result.deliveryId && !byDelivery.has(result.deliveryId)) delete result.deliveryId;
  for (const row of byDelivery.values()) {
    for (const linked of [
      row.parentDeliveryId,
      row.summaryFor,
      row.continuationOf,
      row.resumedBy,
    ].filter(Boolean))
      if (!byDelivery.has(linked!)) throw new PublicError('Backup delegation reference invalid');
    if (row.parentDeliveryId && byDelivery.get(row.parentDeliveryId)?.agentId !== row.sender)
      throw new PublicError('Backup delegation sender invalid');
    if (
      row.delegationPath &&
      (new Set(row.delegationPath).size !== row.delegationPath.length ||
        row.delegationPath.at(-1) !== row.agentId)
    )
      throw new PublicError('Backup delegation path invalid');
    for (const sameTurn of [row.summaryFor, row.continuationOf].filter(Boolean)) {
      const source = byDelivery.get(sameTurn!)!;
      if (source.agentId !== row.agentId || source.conversationId !== row.conversationId)
        throw new PublicError('Backup delegation continuation invalid');
    }
  }
  for (const row of byDelivery.values()) {
    if (row.summarySources?.some((id) => !byDelivery.has(id)))
      throw new PublicError('Backup summary source invalid');
    if (row.summaryFor && !row.noTools)
      throw new PublicError('Backup synthesis must remain tool-less');
    if (row.resumedBy && byDelivery.get(row.resumedBy)?.continuationOf !== row.id)
      throw new PublicError('Backup resumed turn reference invalid');
    for (const link of ['parentDeliveryId', 'resumedBy', 'summaryFor'] as const) {
      let current: import('../shared/types').Delivery | undefined = row;
      const visited = new Set<string>();
      while (current) {
        if (visited.has(current.id) || visited.size >= 16)
          throw new PublicError('Backup delegation cycle or depth invalid');
        visited.add(current.id);
        current = current[link] ? byDelivery.get(current[link]!) : undefined;
      }
    }
  }
  clean.settings = commands['settings.update'].strip().parse(bundle.data.settings);
  validateWorkspaceDefaults(clean.settings, clean.agents.length);
  const clientIds = new Set<string>();
  for (const d of clean.deliveries) {
    if (clientIds.has(d.clientMessageId)) throw new PublicError('Duplicate delivery client id');
    clientIds.add(d.clientMessageId);
  }
  const agents = new Set(clean.agents.map((a: any) => a.id));
  const conversations = new Set(
    [...clean.agents, ...clean.channels, ...clean.threads].map((v: any) => v.id),
  );
  for (const key of collections) {
    const ids = new Set();
    for (const row of clean[key]) {
      if (ids.has(row.id)) throw new PublicError('Duplicate backup record');
      ids.add(row.id);
      if (row.workflowId && !clean.workflows.some((w: any) => w.id === row.workflowId))
        throw new PublicError('Backup references missing workflow');
      if (row.agentId && !agents.has(row.agentId))
        throw new PublicError('Backup references missing agent');
      if (row.agentIds?.some((id: string) => !agents.has(id)))
        throw new PublicError('Backup references missing agent');
    }
  }
  const attachmentCounts = new Map<string, number>(
    clean.messages.map((message: { id: string; attachments?: unknown[] }) => [
      message.id,
      message.attachments?.length || 0,
    ]),
  );
  for (const row of clean.fileFolders)
    if (!validFileFolder(row.id, attachmentCounts))
      throw new PublicError('Backup file folder reference invalid');
  for (const row of clean.sideQuestions) {
    const thread = clean.threads.find((t: any) => t.id === row.conversationId);
    const channel = clean.channels.find((c: any) => c.id === row.conversationId);
    if (
      row.conversationId !== row.agentId &&
      thread?.agentId !== row.agentId &&
      !channel?.agentIds.includes(row.agentId)
    )
      throw new PublicError('Backup side question conversation reference invalid');
  }
  for (const question of clean.questions) {
    const thread = clean.threads.find(
      (row: { id: string; agentId: string }) => row.id === question.conversationId,
    );
    const channel = clean.channels.find(
      (row: { id: string; agentIds: string[] }) => row.id === question.conversationId,
    );
    if (
      question.conversationId !== question.agentId &&
      thread?.agentId !== question.agentId &&
      !channel?.agentIds.includes(question.agentId)
    )
      throw new PublicError('Backup question conversation reference invalid');
    for (const deliveryId of [question.deliveryId, question.answerDeliveryId].filter(Boolean)) {
      const delivery = clean.deliveries.find((row: { id: string }) => row.id === deliveryId);
      if (
        !delivery ||
        delivery.agentId !== question.agentId ||
        delivery.conversationId !== question.conversationId
      )
        throw new PublicError('Backup question delivery reference invalid');
    }
  }
  for (const rows of [clean.messages, clean.deliveries]) {
    const ids = new Set();
    for (const row of rows) {
      if (ids.has(row.id)) throw new PublicError('Duplicate backup record');
      ids.add(row.id);
    }
  }
  for (const m of [...clean.messages, ...clean.deliveries])
    if (
      !conversations.has(m.conversationId) ||
      (m.agentId && !agents.has(m.agentId)) ||
      ('fromAgentId' in m && m.fromAgentId && !agents.has(m.fromAgentId))
    )
      throw new PublicError('Backup conversation reference invalid');
  // Preflight every managed destination. No archive path or arbitrary host file is trusted.
  const files: { path: string; content: string }[] = [];
  for (const skill of clean.skills) {
    skill.agentIds = [...new Set(skill.agentIds)];
    for (const agentId of skill.agentIds)
      for (const base of skill.enabled
        ? ['.agents/skills', '.claude/skills']
        : ['.agentdesk/skills-disabled'])
        files.push({
          path: safePath(core.store.dir, 'Agents', agentId, base, skill.name, 'SKILL.md'),
          content: skillDocument(skill),
        });
  }
  const destinations = new Set<string>();
  for (const file of files) {
    if (destinations.has(file.path)) throw new PublicError('Backup skill destination collision');
    destinations.add(file.path);
    safePath(core.store.dir, file.path);
    if (existsSync(file.path))
      throw new PublicError('Restore destination already has managed skill files');
  }
  if (previewOnly) {
    const keys = [...collections, 'messages', 'deliveries'] as const;
    return {
      preview: true,
      settings: clean.settings,
      counts: Object.fromEntries(keys.map((key) => [key, clean[key].length])),
      items: keys.flatMap((collection) =>
        clean[collection].map((row: { id: string; name?: string }) => ({
          collection,
          id: row.id,
          name: row.name || row.id,
        })),
      ),
    };
  }
  // Files are created exclusively inside the SQLite transaction. Ordinary I/O/DB failure
  // rolls back the database and removes only files created by this restore. A process/OS
  // crash can leave orphan files: restore into a fresh directory after investigating.
  const created: string[] = [];
  try {
    core.store.transaction(() => {
      for (const file of files) {
        mkdirSync(dirname(file.path), { recursive: true, mode: 0o700 });
        writeFileSync(file.path, file.content, { mode: 0o600, flag: 'wx' });
        created.push(file.path);
      }
      for (const key of collections) for (const row of clean[key]) core.store.put(key, row);
      for (const m of clean.messages) core.message(m);
      for (const d of clean.deliveries) core.delivery(d);
      core.store.put('settings', { ...clean.settings, id: 'preferences' });
    });
  } catch (error) {
    for (const path of created.reverse()) {
      try {
        unlinkSync(path);
      } catch {
        /* report restore failure; never delete pre-existing files */
      }
    }
    throw error;
  }
  core.changed();
  return { ok: true, agents: clean.agents.length, messages: clean.messages.length };
}
export function registerBackup(core: Core) {
  core.handlers.set('workspace.storage', () => ({
    databaseBytes: ['agentdesk.db', 'agentdesk.db-wal', 'agentdesk.db-shm'].reduce(
      (total, name) => {
        const path = safePath(core.store.dir, name);
        return total + (existsSync(path) ? statSync(path).size : 0);
      },
      0,
    ),
    agents: core.store.all('agents').length,
    messages: Number(core.store.db.prepare('SELECT COUNT(*) AS n FROM messages').get()?.n || 0),
  }));
  core.handlers.set('workspace.backup', () => workspaceBackup(core));
  const selectedRestore = (
    backup: unknown,
    selection: { collection: string; id: string }[] | undefined,
    preview: boolean,
  ) => {
    if (!selection) return restoreWorkspace(core, backup, preview);
    const original = restoreWorkspace(core, backup, true);
    if (!('items' in original)) throw new PublicError('Import preview unavailable');
    const available = new Set(original.items!.map((item) => item.collection + ':' + item.id));
    const chosen = new Set(selection.map((item) => item.collection + ':' + item.id));
    if (
      chosen.size !== selection.length ||
      selection.some((item) => !available.has(item.collection + ':' + item.id))
    )
      throw new PublicError('Choose distinct items from the verified preview');
    for (const item of selection)
      if (item.collection === 'routineResults' && !chosen.has('routines:' + item.id))
        throw new PublicError('Choose the routine referenced by its result');
    const bundle = JSON.parse(JSON.stringify(backup));
    const originalDeliveryIds = new Set(
      bundle.data.deliveries.map((row: { id: string }) => row.id),
    );
    for (const result of bundle.data.routineResults || [])
      if (
        chosen.has('routineResults:' + result.id) &&
        result.deliveryId &&
        originalDeliveryIds.has(result.deliveryId) &&
        !chosen.has('deliveries:' + result.deliveryId)
      )
        throw new PublicError('Backup routine result delivery reference invalid');
    for (const collection of [...collections, 'messages', 'deliveries'])
      bundle.data[collection] = (bundle.data[collection] || []).filter((row: { id: string }) =>
        chosen.has(collection + ':' + row.id),
      );
    bundle.sha256 = checksum(bundle.data);
    // Ordinary reference validation runs again on the subset, before any I/O.
    // Missing dependencies are not silently imported or replaced with invented records.
    return restoreWorkspace(core, bundle, preview);
  };
  core.handlers.set('workspace.restore', ({ backup, selection }) =>
    selectedRestore(backup, selection, false),
  );
  core.handlers.set('workspace.preview', ({ backup, selection }) =>
    selectedRestore(backup, selection, true),
  );
}
