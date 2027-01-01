import { z } from 'zod';
const id = z.string().regex(/^[a-zA-Z0-9-]{1,120}$/);
const text = z.string().trim().min(1).max(32000);
const args = z
  .array(
    z
      .string()
      .max(4000)
      .refine((s) => !s.includes('\0')),
  )
  .max(40);
export const depthSchemas = {
  'team.state': z.object({ peerId: id.optional() }),
  'team.heartbeat': z.object({ status: z.enum(['online', 'busy', 'offline']) }),
  'team.send': z.object({ peerId: id, text: z.string().trim().min(1).max(12000), clientId: id }),
  'team.typing': z.object({ peerId: id, typing: z.boolean() }),
  'team.read': z.object({ peerId: id, sequence: z.number().int().nonnegative() }),
  'runner.releaseLease': z.object({ id: id }),
  // Registered only with AGENTDESK_DEV_TEST_HOOKS=1 outside --production; otherwise 'Unknown command'.
  'dev.forceLeaseHold': z.object({ id: id }),
  'runner.save': z.object({
    adapterId: z.string().max(60).optional(),
    modelArgs: args.optional(),
    liveSteer: z.boolean().default(false),
    persistent: z.boolean().default(false),
    id: id.optional(),
    name: z.string().min(1).max(80),
    command: z.string().max(1000),
    cwd: z.string().max(1000).optional(),
    args: args.default([]),
    env: z.record(z.string().regex(/^[A-Z][A-Z0-9_]{0,60}$/), z.string().max(4000)).default({}),
    versionArgs: args.default(['--version']),
    modelsArgs: args.default(['--models']),
    signInArgs: args.optional(),
    models: z.array(z.string().min(1).max(120)).min(1).max(100),
    enabled: z.boolean().default(true),
  }),
  'runner.detect': z.object({ id }),
  'runner.install': z.object({ id }),
  'runner.uninstall': z.object({ id }),
  'analytics.status': z.object({}),
  'analytics.record': z.object({}),
  'diagnostics.export': z.object({}),
  'turn.steps': z.object({ deliveryId: id }),
  'analytics.optIn': z.object({ optIn: z.boolean() }),
  // Spec file 00 row 245 (AUD-00-245-H): phone link pairing. Pairing and revoke are administrator actions.
  'phone.status': z.object({}),
  'phone.pair.start': z.object({}),
  'phone.pair.confirm': z.object({ code: z.string().regex(/^\d{6}$/), linkKey: z.string().min(16).max(256) }),
  'phone.revoke': z.object({}),
  // Spec file 03 row 079 (AUD-03-079-B): messaging credentials; values go to the secret store, reads return names only.
  'messaging.credentials.save': z.object({
    connectionId: id,
    displayName: z.string().trim().min(1).max(80),
    credentials: z
      .record(z.string().max(32), z.string().min(1).max(262144))
      .refine((c) => Object.keys(c).length > 0, 'At least one credential is required')
      .refine(
        (c) => Object.keys(c).every((k) => ['botToken', 'appSecret', 'signingSecret', 'webhookVerifyKey'].includes(k)),
        'Unknown messaging credential field',
      ),
  }),
  'messaging.credentials.get': z.object({ connectionId: id }),
  // Spec file 03 row 083 (AUD-03-083-B): joined remote servers; the session bearer is sealed and never listed.
  'joinedServer.join': z.object({
    serverId: z.string().min(1).max(64),
    displayName: z.string().trim().min(6).max(32),
    pinnedFingerprint: z.string().min(16).max(256),
    transportKind: z.enum(['direct', 'tunnel', 'webrtc-v2']),
    apiAddress: z.string().min(1).max(2000),
    sessionBearer: z.string().min(1).max(4096),
  }),
  'joinedServer.list': z.object({ includeRemoved: z.boolean().optional() }),
  'joinedServer.remove': z.object({ serverId: z.string().min(1).max(64) }),
  // Spec file 03 row 084 (AUD-03-084-B): personal vault records; list returns redacted records only.
  'vault.add': z.object({
    collection: z.enum(['webLogins', 'paymentCards', 'billingContacts', 'apiKeys']),
    record: z.record(z.string().max(64), z.any()),
  }),
  'vault.list': z.object({ collection: z.enum(['webLogins', 'paymentCards', 'billingContacts', 'apiKeys']) }),
  'vault.state': z.object({}),
  'vault.reset': z.object({}),
  'vault.remove': z.object({
    collection: z.enum(['webLogins', 'paymentCards', 'billingContacts', 'apiKeys']),
    id: z.string().min(1).max(120),
  }),
  // Spec file 03 row 085 (AUD-03-085-B): external password-manager connector slots; the token is sealed and never listed.
  'passwordConnector.save': z.object({
    slot: z.enum(['A', 'B', 'C']),
    settings: z.object({
      state: z.enum(['disconnected', 'connected']),
      vaultServerAddress: z.string().min(1).max(2000),
      accountSelector: z.string().min(1).max(256),
      pipeName: z.string().min(1).max(128),
    }),
    token: z.string().min(1).max(4096),
  }),
  'passwordConnector.get': z.object({ slot: z.enum(['A', 'B', 'C']) }),
  // Spec file 03 row 088 (AUD-03-088-B): mail accounts; the password is sealed and never listed.
  'mail.account.add': z.object({
    email: z.string().min(3).max(254),
    displayName: z.string().min(1).max(80),
    imap: z.object({ host: z.string().min(1).max(253), port: z.number().int(), tls: z.boolean() }),
    smtp: z.object({ host: z.string().min(1).max(253), port: z.number().int(), tls: z.boolean() }),
    autoconfigPreset: z.string().max(80).optional(),
    password: z.string().min(1).max(4096),
  }),
  'mail.account.list': z.object({}),
  // Spec file 03 row 163 (AUD-03-080-B): MCP connection list; never returns tokens or secrets.
  'mcp.connections.list': z.object({}),
  // Spec file 00 row 664 (AUD-00-245-L): phone contact and group allowlists, set by an administrator.
  'phone.allowlist.set': z.object({
    contacts: z.array(z.object({ id: z.string().min(1).max(200), readOnly: z.boolean() })).max(500),
    groups: z
      .array(z.object({ id: z.string().min(1).max(200), everyMessage: z.boolean(), readOnly: z.boolean() }))
      .max(500),
  }),
  'phone.allowlist.get': z.object({}),
  // Spec file 03 row 161 (AUD-03-078-B): an external agent definition; values are sealed, names are declared up front.
  'externalAgent.save': z.object({
    id,
    command: z.string().min(1).max(512),
    envNames: z.array(z.string().max(64)).max(32),
    values: z.record(z.string().max(64), z.string().max(4096)),
  }),
  // Spec file 03 row 077 (AUD-03-077-B): a custom provider with its wire format, headers, declared models and sealed key.
  'provider.custom.save': z.object({
    id,
    name: z.string().trim().min(1).max(80),
    baseUrl: z.string().min(1).max(2000),
    wireFormat: z.string().min(1).max(40),
    headers: z.array(z.object({ name: z.string().min(1).max(200), value: z.string().max(4096) })).max(16),
    declaredModels: z
      .array(
        z.object({
          id: z.string().min(1).max(200),
          contextWindow: z.number(),
          maxOutput: z.number().optional(),
        }),
      )
      .min(1)
      .max(256),
    apiKey: z.string().max(4096).optional(),
  }),
  'runner.signin': z.object({ id }),
  'runner.resume': z.object({
    agentId: id,
    conversationId: id.optional(),
    text: text.default('Resume the previous session.'),
  }),
  'provider.modelUse': z.object({ id, model: z.string().min(1).max(120), enabled: z.boolean() }),
  'provider.accountAdd': z.object({ id, apiKey: z.string().trim().min(1).max(4000) }),
  'provider.preferences': z.object({ id }),
  'provider.context': z.object({
    id,
    mode: z.enum(['size', 'model']),
    tokens: z.number().int().min(4096).max(1000000).optional(),
  }),
  'provider.accountAssign': z.object({
    agentId: id,
    accountId: id,
    model: z.string().min(1).max(120),
  }),
  'provider.accounts': z.object({ id, keys: z.array(z.string().min(1).max(4000)).max(10) }),
  'provider.agentBackups': z.object({ agentId: id }),
  'provider.backups': z.object({
    agentId: id,
    models: z
      .array(z.object({ provider: id, model: z.string().min(1).max(120) }))
      .max(5)
      .refine(
        (rows) =>
          new Set(rows.map((row) => JSON.stringify([row.provider, row.model]))).size ===
          rows.length,
        'Choose distinct backup models',
      ),
  }),
  'provider.discover': z.object({}),
  'depth.list': z.object({}),
  'runner.status': z.object({}),
  'agent.question': z.object({
    agentId: id,
    conversationId: id.optional(),
    text,
    kind: z.enum(['question', 'overview']).default('question'),
  }),
  'agent.sideQuestions': z.object({ agentId: id, conversationId: id.optional() }),
  'agent.propose': z.object({ agentId: id, description: text }),
  'agent.helper': z.object({ agentId: id, text }),
  'agent.review': z.object({ agentId: id }),
  'review.decide': z.object({ id, approved: z.boolean() }),
  'agent.portable': z.object({ id }),
  'agent.import': z.object({ bundle: z.unknown() }),
  'agent.policy': z.object({ agentId: id, allowed: z.array(id).max(200) }),
  'channel.control': z.object({
    id,
    action: z.enum(['stop', 'resume', 'reassign', 'delegate', 'archive', 'restore']),
    agentId: id.optional(),
    text: text.optional(),
  }),
  'customer.save': z.object({
    id: id.optional(),
    name: z.string().trim().min(1).max(120),
    email: z.union([z.email(), z.literal('')]).default(''),
    notes: z.string().max(32000).default(''),
    tags: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  }),
  'customer.delete': z.object({ id }),
  'customer.list': z.object({ query: z.string().max(200).default('') }),
  'customer.csv': z.object({ csv: z.string().max(1000000).optional() }),
  'catalog.list': z.object({}),
  'catalog.install': z.object({ id }),
  'catalog.uninstall': z.object({ id }),
  'routine.options': z.object({ id, quiet: z.boolean().optional(), token: z.boolean().optional() }),
  'routine.retry': z.object({ id }),
  'workflow.folder': z.object({ id, folder: z.string().max(80) }),
  'workflow.history': z.object({ id }),
  'mail.configure': z.object({
    host: z.string().min(1).max(253),
    imapPort: z.number().int().min(1).max(65535),
    smtpPort: z.number().int().min(1).max(65535),
    user: z.string().min(1).max(254),
    password: z.string().min(1).max(4000),
    tls: z.boolean().default(true),
  }),
  'mail.read': z.object({ id, read: z.boolean().default(true) }).strict(),
  'mail.tags': z.object({ id, tags: z.array(z.string().trim().min(1).max(40)).max(20) }).strict(),
  'mail.rule': z
    .object({
      id: id.optional(),
      field: z.enum(['from', 'subject']),
      contains: z.string().trim().min(1).max(200),
      tag: z.string().trim().min(1).max(40),
      enabled: z.boolean().default(true),
    })
    .strict(),
  'mail.ruledelete': z.object({ id }).strict(),
  'mail.sync': z.object({}),
  'mail.draft': z.object({
    id: id.optional(),
    to: z.union([z.email(), z.literal('')]).default(''),
    subject: z.string().max(200).default(''),
    text: z.string().max(32000).default(''),
  }),
  'mail.send': z.object({ id }),
  'mail.suggest': z.object({ id, agentId: id }),
  'mail.template': z.object({ name: z.string().min(1).max(80), text }),
  'mcp.renew': z.object({ id }),
  'mcp.target': z.object({ serverId: id, agentId: id, accountId: id.optional() }),
  'mcp.oauthstart': z.object({
    serverId: id,
    name: z.string().min(1).max(80),
    authorizeUrl: z.url(),
    revokeUrl: z.url().optional(),
    tokenUrl: z.url(),
    clientId: z.string().min(1).max(200),
    // AUD-00-140-B: an optional confidential-client secret, held in the vault and sent only on the token exchange.
    clientSecret: z.string().min(1).max(2000).optional(),
    // AUD-00-140-B: RFC 6749 scope tokens (no spaces, quotes, backslashes or control characters).
    scopes: z
      .array(z.string().min(1).max(200).regex(/^[\x21\x23-\x5B\x5D-\x7E]+$/))
      .max(50)
      .optional(),
    // AUD-00-140-B: absolute, no fragment, no credentials; HTTPS, or plain HTTP only on loopback (local relay).
    redirectUri: z.url().refine((value) => {
      const u = new URL(value);
      if (u.hash || u.username || u.password) return false;
      if (u.protocol === 'https:') return true;
      return u.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(u.hostname);
    }, 'redirect URI must be HTTPS or loopback HTTP, with no fragment or credentials'),
  }),
  'mcp.oauthfinish': z.object({
    state: z.string().min(1).max(200),
    code: z.string().min(1).max(2000),
  }),
  'workspace.existing': z.object({}),
  'thread.deletions': z.object({
    threadId: z.string().min(1).max(200),
    since: z.string().max(40).optional(),
  }),
  'mcp.accountdelete': z.object({ id }),
  'mcp.revoke': z.object({ serverId: id, agentId: id }),
  'mcp.grant': z.object({
    serverId: id,
    agentId: id,
    tools: z.array(z.string().min(1).max(120)).max(100),
  }),
} as const;
