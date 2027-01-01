import { surfacePreferences } from './surfaces';
import { questionCommands } from './question-contracts';
import { reachSchemas } from './reach-contracts';
import { webSchemas } from './web-contracts';
import { depthSchemas } from './depth-contracts';
import { z } from 'zod';
import type { Graph } from './types';
const id = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-zA-Z0-9-]+$/);
const name = z.string().trim().min(1).max(80);
// Spec file 04 (AUD-04-001-A): profile display names are 3 to 20 characters and carry no invisible or control characters.
const profileDisplayName = z
  .string()
  .trim()
  .min(3)
  .max(20)
  .refine((v) => !/[\p{Cc}\p{Cf}]/u.test(v), 'Profile names cannot contain invisible or control characters');
const text = z.string().trim().min(1).max(100000);
const agentFields = {
  chatColor: z.enum(['inherit', 'mint', 'amber', 'rose', 'sky', 'violet']).default('inherit'),
  voiceEnabled: z.boolean().default(true),
  spokenReplies: z.boolean().default(false),
  name,
  avatarStyle: z.enum(['enamel', 'outline', 'soft']).optional(),
  avatarEyes: z.number().int().min(0).max(2).nullable().optional(),
  effort: z.enum(['default', 'low', 'medium', 'high']).default('default'),
  compactReplies: z.boolean().default(false),
  replyFormat: z.enum(['text', 'json']).default('text'),
  title: z.string().max(120).default(''),
  description: z.string().max(2000).default(''),
  serviceTier: z.string().max(64).default(''),
  instructions: z.string().max(32000).default(''),
  provider: z.string().max(120).default('demo'),
  model: z.string().max(160).default('demo-v1'),
  hue: z.number().min(0).max(360).default(245),
  shape: z.number().int().min(0).max(11).default(0),
  pinned: z.boolean().default(false),
  hidden: z.boolean().default(false),
  unread: z.boolean().default(false),
  muted: z.boolean().default(false),
  notificationLevel: z.enum(['inherit', 'all', 'needs-me', 'none']).default('inherit'),
  reviewAfterTurns: z.boolean().default(false),
  autoRotateContext: z.boolean().default(false),
  previewTasks: z.boolean().default(false),
  // Unset means the 16000-token effective budget that agents had before. A larger one is an explicit choice.
  contextWindow: z.number().int().min(1024).max(1000000).default(16000),
  busyMode: z.enum(['queue', 'steer']).default('queue'),
  folder: z.string().max(80).default(''),
};
const graph: z.ZodType<Graph> = z.object({
  nodes: z
    .array(
      z.object({
        id,
        kind: z.enum([
          'trigger',
          'prompt',
          'agent',
          'model',
          'condition',
          'approval',
          'output',
          'note',
          'loop',
          'group',
          'asset',
          'image',
        ]),
        name,
        x: z.number().finite().min(-10000).max(20000),
        y: z.number().finite().min(-10000).max(20000),
        text: z.string().max(32000),
        agentId: id.optional(),
        locked: z.boolean().optional(),
        outputMode: z.enum(['result', 'notification']).optional(),
        outputTitle: z.string().max(120).optional(),
        color: z.enum(['inherit', 'mint', 'amber', 'rose', 'sky', 'violet']).optional(),
        check: z.string().max(2000).optional(),
        body: z.lazy(() => graph).optional(),
        iterations: z.number().int().min(1).max(10).optional(),
      }),
    )
    // AUD-04-007-B: the spec's canvas limits (200 nodes, 400 edges).
    .max(200),
  edges: z
    .array(
      z.object({
        id,
        from: id,
        to: id,
        type: z.enum(['text', 'image', 'file']),
        branch: z.enum(['yes', 'no']).optional(),
      }),
    )
    .max(400),
});
// Message attachment caps (spec 04, section 1.2; 0.96.7 delta DLT-COR-02 keeps them unchanged).
export const ATTACHMENT_FILE_MAX_BYTES = 104_857_600;
export const ATTACHMENT_SUBMISSION_MAX_BYTES = 262_144_000;
// Base64 of one maximum file plus a data-URL prefix allowance.
const ATTACHMENT_CONTENT_MAX_CHARS = Math.ceil(ATTACHMENT_FILE_MAX_BYTES / 3) * 4 + 300;
export function attachmentSubmissionOk(sizes: number[]) {
  return sizes.reduce((total, n) => total + n, 0) <= ATTACHMENT_SUBMISSION_MAX_BYTES;
}

export const commandSchemas = {
  ...questionCommands,
  ...depthSchemas,
  ...webSchemas,
  ...reachSchemas,
  'mcp.servers': z.object({}),
  'mcp.save': z.object({
    id: id.optional(),
    name,
    executable: z
      .string()
      .min(1)
      .max(2000)
      .refine((s) => !s.includes('\0')),
    args: z
      .array(
        z
          .string()
          .max(2000)
          .refine((s) => !s.includes('\0')),
      )
      .max(50),
    enabled: z.boolean(),
  }),
  'mcp.delete': z.object({ id }),
  'mcp.tools': z.object({ id }),
  'mcp.probe': z.object({
    executable: z
      .string()
      .min(1)
      .max(2000)
      .refine((s) => !s.includes('\0')),
    args: z
      .array(
        z
          .string()
          .max(2000)
          .refine((s) => !s.includes('\0')),
      )
      .max(50),
  }),
  'mcp.request': z.object({
    id,
    agentId: id.optional(),
    accountId: id.optional(),
    tool: z.string().min(1).max(200),
    args: z.record(z.string(), z.unknown()),
  }),
  'mcp.decide': z.object({
    id,
    approved: z.boolean(),
    relevant: z.boolean().default(true),
    always: z.boolean().default(false),
  }),
  'folder.save': z.object({ id: id.optional(), name }),
  'folder.delete': z.object({ id }),
  'item.move': z.object({ id, kind: z.enum(['agents', 'channels']), folder: z.string().max(120) }),
  'item.reorder': z.object({ kind: z.enum(['agents', 'channels']), ids: z.array(id).max(100) }),
  'message.react': z.object({ id, reaction: z.enum(['', 'like', 'heart', 'idea']) }),
  'message.search': z.object({
    agentId: id,
    conversationId: id.optional(),
    query: z.string().trim().min(1).max(200),
  }),
  'delivery.resumeReplies': z.object({ id }),
  'delivery.retry': z.object({ id, clientMessageId: id }),
  'delivery.resume': z.object({ id, clientMessageId: id }),
  'channel.summarize': z.object({ id, clientMessageId: id }),
  'workspace.snapshot': z.object({}),
  'workspace.demo': z.object({}),
  'agent.create': z.object(agentFields),
  'provider.save': z.object({
    id: id.optional(),
    name,
    baseUrl: z
      .url()
      .max(2000)
      .refine((v) => {
        const u = new URL(v);
        return (
          ['https:', 'http:'].includes(u.protocol) &&
          !u.username &&
          !u.password &&
          !u.search &&
          !u.hash
        );
      }, 'Use an HTTP(S) URL without credentials, query, or fragment'),
    models: z.array(z.string().trim().min(1).max(120)).min(1).max(2000),
    modelDetails: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(120),
          displayName: z.string().trim().max(120).optional(),
          contextWindow: z.number().int().min(1).max(10000000).optional(),
          maxOutput: z.number().int().min(1).max(10000000).optional(),
          reasoningEfforts: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
          inputModalities: z.array(z.enum(['text', 'image', 'audio', 'video'])).max(4).optional(),
        }),
      )
      .max(2000)
      .optional(),
    apiKey: z.string().max(4000).optional(),
    enabled: z.boolean().default(true),
  }),
  'provider.probe': z.object({ id }),
  'provider.delete': z.object({ id }),
  'channel.save': z.object({
    id: id.optional(),
    name,
    purpose: z.string().max(2000).default(''),
    agentIds: z.array(id).min(1).max(20),
    leadId: id,
  }),
  'channel.archive': z.object({ id, archived: z.boolean() }),
  'thread.create': z.object({ agentId: id, name, sourceMessageId: id.optional() }),
  'thread.update': z.object({ id, name: name.optional(), archived: z.boolean().optional() }),
  'thread.delete': z.object({ id }),
  'agent.message': z.object({ fromId: id, toId: id, text, clientMessageId: id }),
  'routine.save': z.object({
    id: id.optional(),
    name,
    agentId: id,
    prompt: text,
    kind: z.enum(['once', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'cron']),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    cron: z.string().max(255).default('0 9 * * 1-5'),
    timezone: z.string().min(1).max(100),
    startAt: z.number().int().positive(),
    // 0.96.7 delta (DLT-ADD-04): optional end time; a due run after it is not started.
    endsAt: z.number().int().positive().optional(),
    enabled: z.boolean().default(true),
  }),
  'routine.toggle': z.object({ id, enabled: z.boolean() }),
  'routine.run': z.object({ id, requestId: id }),
  'routine.delete': z.object({ id }),
  'memory.save': z.object({
    id: id.optional(),
    source: z.enum(['added', 'learned']).optional(),
    agentId: id,
    text: z.string().trim().min(1).max(500),
    relevant: z.boolean().default(true),
    always: z.boolean().default(false),
  }),
  'memory.delete': z.object({ id }),
  'memory.restore': z.object({ id }),
  'memory.clear': z.object({ agentId: id }),
  'skill.save': z.object({
    id: id.optional(),
    name: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(60),
    description: z.string().trim().min(1).max(1024),
    content: z.string().min(1).max(32000),
    agentIds: z.array(id).max(100),
    enabled: z.boolean().default(true),
  }),
  'skill.export': z.object({ id }),
  'skill.import': z.object({
    id: id.optional(),
    bundle: z.string().max(180000),
    agentIds: z.array(id).max(100),
    enabled: z.boolean().default(true),
  }),
  'skill.delete': z.object({ id }),
  'vault.save': z.object({
    id: id.optional(),
    name,
    kind: z.enum(['login', 'apiKey', 'contact', 'card']),
    username: z.string().max(200).default(''),
    website: z.string().max(520).default(''),
    secret: z.string().max(16000).optional(),
    notes: z.string().max(4000).optional(),
  }),
  'vault.delete': z.object({ id }),
  'vault.grant': z.object({ vaultId: id, agentId: id, granted: z.boolean() }),
  'vault.requestStepUp': z.object({ vaultId: id, agentId: id }),
  'vault.decideRequest': z.object({ id, approve: z.boolean() }),
  'vault.importCsv': z.object({
    text: z.string().max(1000000),
    mapping: z.object({
      name: z.number().int().min(0).max(200).optional(),
      username: z.number().int().min(0).max(200).optional(),
      secret: z.number().int().min(0).max(200),
      website: z.number().int().min(0).max(200).optional(),
      notes: z.number().int().min(0).max(200).optional(),
    }),
    preview: z.boolean().default(false),
  }),
  'team.capabilities': z.object({}),
  'team.invite': z.object({ email: z.email().max(254), role: z.enum(['admin', 'member']) }),
  'settings.update': z
    .object({
      defaultTimezone: z.string().min(1).max(100).optional(),
      threadsAtSameTime: z.number().int().min(1).max(64).optional(),
      parallelThreadsPerAgent: z.number().int().min(1).max(16).optional(),
      agentLimit: z.number().int().min(1).max(10000).optional(),
      defaultPreviewTasks: z.boolean().optional(),
      defaultBusyMode: z.enum(['queue', 'steer']).optional(),
      experimentalConnections: z.boolean().optional(),
      memoryReviewEnabled: z.boolean().optional(),
      memoryReviewTurns: z.number().int().min(1).max(1000).optional(),
      memoryReviewIdleMinutes: z.number().int().min(1).max(1440).optional(),
      memoryDepth: z.number().int().min(1).max(50).optional(),
      dockPreferences: surfacePreferences.optional(),
      islandPreferences: surfacePreferences.optional(),
      responseStyle: z.enum(['live', 'final']).optional(),
      sharedInstructions: z.string().max(8000).optional(),
      defaultInstructions: z.string().max(16000).optional(),
      defaultProvider: z.string().max(120).optional(),
      defaultModel: z.string().max(120).optional(),
      notificationLevel: z.enum(['all', 'needs-me', 'none']).optional(),
      workspaceName: name.optional(),
      profileName: profileDisplayName.optional(),
      sendShortcut: z.enum(['enter', 'mod-enter']).optional(),
      showSteps: z.boolean().optional(),
      compactActions: z.boolean().optional(),
      readAloud: z.boolean().optional(),
      speechVoice: z.string().max(300).optional(),
      taskSound: z.enum(['classic', 'soft', 'off']).optional(),
      actionTone: z.enum(['classic', 'soft', 'off']).optional(),
      browserSound: z.boolean().optional(),
      actionSound: z.boolean().optional(),
      speechSpeed: z.enum(['0.75', '1', '1.25', '1.5', '2']).optional(),
      notifications: z.boolean().optional(),
      preview: z.boolean().optional(),
      accent: z
        .string()
        .regex(/^(#[0-9a-fA-F]{6}|var\(--accent-primary\))$/)
        .optional(),
      bubbleStyle: z.enum(['Solid', 'Tint', 'Classic']).optional(),
      chatOrder: z.enum(['Manual', 'Recent activity']).optional(),
      agentsUseCredits: z.boolean().optional(),
      askForCredits: z.boolean().optional(),
    })
    .strict(),
  'workspace.export': z.object({}),
  'workspace.storage': z.object({}),
  'workspace.backup': z.object({}),
  'workspace.restore': z.object({
    backup: z.unknown(),
    selection: z
      .array(z.object({ collection: z.string().max(120), id }))
      .max(1100000)
      .optional(),
  }),
  'workspace.preview': z.object({
    backup: z.unknown(),
    selection: z
      .array(z.object({ collection: z.string().max(120), id }))
      .max(1100000)
      .optional(),
  }),
  'marketplace.install': z.object({ templateId: id }),
  'marketplace.skill': z.object({ templateId: id, agentId: id }),
  'workflow.trigger': z.object({
    id,
    kind: z.enum(['webhook', 'schedule', 'email', 'chat', 'repository']),
    enabled: z.boolean(),
    cron: z.string().max(100).default('0 9 * * *'),
    timezone: z.string().max(100).default('UTC'),
    match: z
      .object({
        sender: z.string().max(200).optional(),
        channel: z.string().max(200).optional(),
        repository: z.string().max(200).optional(),
        branch: z.string().max(200).optional(),
      })
      .strict()
      .optional(),
  }),
  'workflow.triggers': z.object({}),
  'workflow.create': z.object({ name, graph: graph.optional() }),
  'workflow.save': z.object({
    id,
    name,
    revision: z.number().int().min(0),
    graph,
    paused: z.boolean().optional(),
  }),
  // 0.96.7 delta (DLT-ACT-020): run a node in its own isolated thread.
  'workflow.agent.runinthread.toggle': z.object({ id, nodeId: id, enabled: z.boolean() }),
  // 0.96.7 delta (DLT-ACT-017): outbound email action and delivery mode.
  'workflow.email.output.configure': z.object({
    id,
    action: z.enum(['reply', 'new_email']),
    delivery: z.enum(['draft', 'auto_send']),
  }),
  // 0.96.7 delta (DLT-ACT-018): overlap mode and parallel limit (2 to 10, default 3).
  'workflow.concurrency.configure': z.object({
    id,
    mode: z.enum(['skip', 'queue', 'parallel']),
    limit: z.number().int().min(2).max(10).default(3),
  }),
  // DLT-ACT-019: runs drawer. list = search and filter runs; stopAll = stop every active run (optionally one workflow).
  'workflow.runs.drawer.act': z.object({
    action: z.enum(['list', 'stopAll']),
    query: z.string().max(200).optional(),
    status: z.enum(['running', 'approval', 'done', 'failed', 'stopped']).optional(),
    workflowId: id.optional(),
  }),
  'workflow.delete': z.object({ id }),
  'workflow.versions': z.object({ id }),
  'workflow.restore': z.object({ id, versionId: id, revision: z.number().int().min(0) }),
  'workflow.retry': z.object({ id }),
  'workflow.run': z.object({ id, requestId: id, nodeId: id.optional() }),
  'workflow.stop': z.object({ id }),
  'workflow.decide': z.object({ id, nodeId: id, approved: z.boolean() }),
  'browser.open': z.object({
    agentId: id,
    url: z.string().max(8192).default('agentdesk://welcome'),
  }),
  'browser.close': z.object({ id }),
  'browser.agentClose': z.object({ id, agentId: id }),
  // AUD-00-174-C: add, edit or delete an address proxy (share and stop-share are a later clause).
  // One flat object (not a union) so the MCP tool schema stays type object; the store checks the fields per action.
  'server.browserproxies.manage': z.object({
    action: z.enum(['add', 'edit', 'delete']),
    proxyId: z.string().regex(/^[0-9a-f]{32}$/).optional(),
    scheme: z.enum(['socks5', 'http', 'https']).optional(),
    host: z.string().min(1).max(255).optional(),
    port: z.number().int().min(1).max(65535).optional(),
    username: z.string().max(255).optional(),
    password: z.string().max(4096).optional(),
  }),
  // AUD-00-200-C: create, rename, recolour, or assign or clear a proxy for a browser profile.
  'server.browserprofiles.manage': z.object({
    action: z.enum(['create', 'rename', 'recolor', 'assign-proxy']),
    profileId: z.string().regex(/^[0-9a-f]{32}$/).optional(),
    name: z.string().min(1).max(80).optional(),
    accentHue: z.number().int().optional(),
    proxyId: z.string().regex(/^[0-9a-f]{32}$/).nullable().optional(),
  }),
  'browser.focus': z.object({ id }),
  'browser.session': z.object({
    agentId: id,
    mode: z.enum(['agent', 'shared', 'named']),
    name: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,60}$/)
      .optional(),
  }),
  'browser.loginRequests': z.object({}),
  // AUD-03-096-E: the browser host's open tabs list (read-only, owner only).
  'browser.openTabs': z.object({}),
  'browser.login': z.object({
    id,
    vaultId: id.optional(),
    passwordRef: z.string().regex(/^e[0-9]+$/),
    usernameRef: z
      .string()
      .regex(/^e[0-9]+$/)
      .optional(),
    submitRef: z.string().regex(/^e[0-9]+$/),
  }),
  'browser.secureInput': z
    .object({ id, secret: z.string().min(1).max(4000).optional(), vaultId: id.optional() })
    .refine(
      (v) => Boolean(v.secret) !== Boolean(v.vaultId),
      'Choose either secure input or a saved login',
    ),
  'browser.navigate': z.object({ id, url: z.string().max(8192) }),
  'browser.takeover': z.object({ id, takeover: z.boolean() }),
  'browser.view': z.object({ id }),
  'browser.snapshot': z.object({ id }),
  'browser.action': z.object({
    id,
    kind: z.enum(['click', 'type', 'press', 'back', 'forward', 'reload', 'scroll']),
    x: z.number().min(0).max(1200).optional(),
    y: z.number().min(0).max(2000).optional(),
    // AUD-04-008: typed browser text is up to 50,000 characters (spec).
    text: z.string().max(50000).optional(),
    key: z.enum(['Enter', 'Tab', 'Escape', 'Backspace', 'ArrowDown', 'ArrowUp']).optional(),
    ref: z
      .string()
      .regex(/^e[0-9]+$/)
      .optional(),
  }),
  'browser.agentAction': z.object({
    id,
    agentId: id.optional(),
    kind: z.enum(['click', 'type', 'press', 'scroll']),
    x: z.number().min(0).max(1200).optional(),
    y: z.number().min(0).max(2000).optional(),
    // AUD-04-008: typed browser text is up to 50,000 characters (spec).
    text: z.string().max(50000).optional(),
    key: z.enum(['Enter', 'Tab', 'Escape', 'Backspace', 'ArrowDown', 'ArrowUp']).optional(),
    ref: z
      .string()
      .regex(/^e[0-9]+$/)
      .optional(),
  }),
  'agent.update': z.object({
    id,
    ...Object.fromEntries(
      Object.entries(agentFields).map(([k, v]) => [
        k,
        (v instanceof z.ZodDefault ? v.unwrap() : v).optional(),
      ]),
    ),
  }),
  'agent.delete': z.object({ id }),
  'agent.duplicate': z.object({ id }),
  'message.steer': z.object({
    agentId: id,
    conversationId: id.optional(),
    text: z.string().trim().min(1).max(4000),
  }),
  'message.send': z.object({
    agentId: id,
    conversationId: id.optional(),
    clientMessageId: id,
    text,
    replyTo: id.optional(),
    recipientId: id.optional(),
    attachments: z
      .array(
        z
          .object({
            name: z
              .string()
              .min(1)
              .max(255) // AUD-04-005-B: the spec's filename limit
              .refine(
                (v) => !/[\\/\x00-\x1f]/.test(v) && v !== '.' && v !== '..',
                'Use a plain attachment filename',
              ),
            size: z.number().int().min(0).max(ATTACHMENT_FILE_MAX_BYTES),
            content: z
              .string()
              .max(ATTACHMENT_CONTENT_MAX_CHARS)
              .regex(
                /^data:[a-zA-Z0-9!#$&^_.+\/-]*;base64,[a-zA-Z0-9+/=]*$/,
                'Attachment must be a base64 data URL',
              ),
          })
          .refine((a) => {
            const data = a.content.split(',')[1];
            return (
              data.length % 4 === 0 &&
              /^[A-Za-z0-9+/]*={0,2}$/.test(data) &&
              (data.length / 4) * 3 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0) ===
                a.size
            );
          }, 'Attachment byte size must match its base64 content'),
      )
      .max(10)
      .refine(
        (list) => attachmentSubmissionOk(list.map((a) => a.size)),
        'Attachments total more than 262,144,000 bytes per submission',
      )
      .optional(),
  }),
  'message.pin': z.object({ id, pinned: z.boolean() }),
  'message.delete': z.object({ id }),
  'message.edit': z.object({ id, text, clientMessageId: id }),
  'queue.update': z.object({
    id,
    approvePreview: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    text: text.optional(),
    hold: z.boolean().optional(),
    queueOrder: z.number().finite().optional(),
  }),
  'queue.delete': z.object({ id }),
  'agent.interrupt': z.object({ id, conversationId: id.optional() }),
  // 0.96.7 delta (DLT-ACT-004): stop every background task (task-lane delivery) of a conversation.
  'conversation.activity.stopbackground': z.object({ conversationId: id }),
  // 0.96.7 delta (DLT-ACT-068 / DLT-FEAT-12): retry policy mode for a channel's runs.
  'channelsettings.retry.control': z.object({
    id,
    mode: z.enum(['retry_then_ask_lead', 'retry_then_backup_model', 'wait_for_me']),
  }),
} as const;
export type CommandName = keyof typeof commandSchemas;
export type CommandInput<K extends CommandName> = z.input<(typeof commandSchemas)[K]>;
export { id, name, text };
