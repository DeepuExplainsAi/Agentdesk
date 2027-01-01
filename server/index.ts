import { currentActor } from './request-context';
import { providerSignedIn } from './provider-sign-in';
import { openEventStream } from './event-stream';
import { registerTeamDepth } from './team-depth';
import { remoteAccessAllowed } from './remote-access';
import { Messaging } from './messaging';
import { Operations } from './operations';
import { PushService } from './push';
import { ExtensionService } from './extension';
import { registerAdapters } from './adapters';
import { registerWebFeatures } from './web-features';
import { registerUserState } from './user-state';
import { actors } from './request-context';
import { stopProcesses } from './safe-mode';
import { TeardownRegistry } from './teardown-registry';
import { startCalendarFeedServer } from './calendar-feed-server';
import { attachPhoneLink } from './phone-link-wiring';
import { startHandoffPipe } from './secret-handoff-pipe';
import { registerCustomProviders } from './custom-provider-commands';
import { registerExternalAgentCommands } from './external-agent-commands';
import { registerMessagingCredentialCommands } from './messaging-credential-commands';
import { registerJoinedServerCommands } from './joined-server-commands';
import { registerVaultCommands } from './vault-commands';
import { registerConnectorCommands } from './password-connector-commands';
import { registerMailAccountCommands } from './mail-account-commands';
import { registerMcpConnectionCommands } from './mcp-connection-commands';
import { feedPathSecret } from './calendar-feed';
import { registerShutdownSteps } from './shutdown-steps';
import { z } from 'zod';
import { commandSchemas } from '../shared/contracts';
import { logRecord, writeLogLine } from './structured-log';
import { startStallMonitor } from './stall-monitor';
import { openStallLog, stallEpisodeLine } from './stall-diagnostic';
import { registerMcpOAuth } from './mcp-oauth';
import { MailService } from './mail';
import { registerCustomers } from './customers';
import { registerLocalCatalog } from './local-catalog';
import { registerDiagnostics } from './diagnostics';
import { RoutineDepth } from './routine-depth';
import { Depth } from './depth';
import { registerRunner } from './runner';
import { WorkflowTriggers } from './workflow-triggers';
import { RepositoryWatch } from './repository-watch';
import { registerMcp } from './mcp-client';
import { registerOrganization } from './organization';
import { registerSkillBundles } from './skill-bundle';
import { registerBackup } from './backup';
import { CommandGateway } from './api-security';
import { Auth, AccessError, type Identity } from './auth';
import { downloadAttachment } from './attachments';
import { PublicError, publicMessage } from './public-error';
import { safePath } from './safe-path';
import './environment';
import express from 'express';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { Core } from './core';
import { NewerDatabaseError, Store } from './db';
import { queueCounts, startProcessMonitor } from './process-monitor';
import { checkpointWal, startWalCheckpointer } from './wal-checkpointer';
import { startCheckpointLoop } from './wal-checkpoint-wiring';
import { Runtime } from './runtime';
import { bootOrder } from './boot-plan';
import { registerWorkspaceDiscovery } from './workspace-discovery-command';
import { registerThreadDeletions } from './thread-deletions';
import { Secrets } from './secrets';
import { registerBrowserProxyManage } from './browser-proxy-manage';
import { registerBrowserProfileManage } from './browser-profile-manage';
import { registerProviders } from './providers';
import { Routines } from './routines';
import type { Routine } from '../shared/types';
import { registerKnowledge } from './knowledge';
import { BrowserService } from './browser';
import { Workflows } from './workflows';
import { registerSettings } from './settings';
import { storageAlertCode } from './busy-retry';
import { RetentionScheduler } from './data-retention';
import { bootAttempt, bootReachedRunning } from './start-attempts';
import { armCleanExitWatchdog } from './clean-exit-watchdog';
import { clearHaltMarker, createHaltMarker, writeHaltMarker } from './start-halt';
import { startRunMarker } from './run-marker-service';
// AUD-01-001-AZ: the boot plan is validated before any service starts (unknown or cyclic plans throw).
bootOrder();
const dir = resolve(process.env.AGENTDESK_DATA_DIR || '.agentdesk');
// AUD-03-072-C: each start is counted on disk before the database opens. Three unfinished starts in a row need recovery.
mkdirSync(dir, { recursive: true });
const startAttemptsFile = join(dir, 'start-attempts.json');
const bootVersion = process.env.npm_package_version ?? 'unknown';
const boot = await bootAttempt(startAttemptsFile, bootVersion, Date.now());
if (boot.recoveryNeeded)
  writeLogLine(JSON.stringify({ event: 'crash-loop-recovery-needed', consecutiveBootFailures: boot.state.consecutiveBootFailures }));
// AUD-03-073-B: a failed open that is not a newer database writes the startup-failed halt marker, then rethrows.
let openedStore: Store;
try {
  openedStore = await Store.open(dir);
} catch (error) {
  if (!(error instanceof NewerDatabaseError))
    writeHaltMarker(join(dir, 'start-halt.json'), createHaltMarker({ reason: 'startup-failed', appVersion: bootVersion, now: Date.now(), error }));
  throw error;
}
export const core = new Core(openedStore);
// AUD-01-007-C: the run marker keeps a live record of this run (written on start, every 60 s, and on quit).
const runMarker = startRunMarker({
  file: join(dir, 'run-marker.json'),
  appVersion: bootVersion,
  clock: () => Date.now(),
  schedule: (fn, ms) => {
    const handle = setInterval(fn, ms);
    return { clear: () => clearInterval(handle) };
  },
});
// DLT-FEAT-05: the daily side-thread retention pass (first pass 5 minutes after start; disabled by default).
const retentionScheduler = new RetentionScheduler(core, dir, Date.now()).start();
// Spec file 00, row 223: WAL checkpoints run on a worker thread, every 60 seconds, stopped at shutdown.
const stopWalCheckpoints = startWalCheckpointer(join(dir, 'agentdesk.db'), 60000);
// AUD-03-001: the automatic checkpoint rises to 8,000 frames while the checkpointer worker runs.
core.store.useWorkerCheckpoints(true);
// Spec file 01, section 8.9 row 2: the counting checkpoint loop runs off real store commits; stopped before the store closes.
const walCheckpoints = startCheckpointLoop(core.store, {
  runPass: () => checkpointWal(join(dir, 'agentdesk.db')),
  walPath: join(dir, 'agentdesk.db-wal'),
  tickMs: 1000,
});
const runtime = new Runtime(core);
// Spec file 01, section 8.9: resource samples go to the data folder; stopped at shutdown.
const stopResourceMonitor = startProcessMonitor(dir, () =>
  queueCounts({
    activeRuns: runtime.active.size,
    deliveries: core.snapshot().deliveries,
    attentionEntries: core.attentionQueue().length,
  }),
);
// AUD-01-004-E: the main-thread stall monitor writes each capture episode to the diagnostic log.
const stallLog = openStallLog(dir);
const stallMonitor = startStallMonitor({
  onCapture: (episode) => stallLog.append(stallEpisodeLine(episode, Date.now())),
});
const secrets = new Secrets(core.store);
// Spec file 02 (AUD-00-174-C): the browser proxy add, edit and delete action.
registerBrowserProxyManage(core, secrets);
// Spec file 02 (AUD-00-200-C): the browser profile create, rename, recolour and proxy actions.
registerBrowserProfileManage(core);
// AUD-03-112: a provider with no credential holds its lanes at sign-in.
runtime.providerSignedIn = (providerId) => providerSignedIn(core.store, secrets, providerId);
registerProviders(core, secrets, runtime);
// Spec file 03 row 077 (AUD-03-077-B): custom provider save with endpoint record and sealed key.
registerCustomProviders(core, secrets);
// Spec file 03 row 161 (AUD-03-078-B): external agent definitions with sealed values.
registerExternalAgentCommands(core, secrets);
// Spec file 03 row 079 (AUD-03-079-B): messaging credentials; reads return field names only.
registerMessagingCredentialCommands(core, secrets);
// Spec file 03 row 083 (AUD-03-083-B): joined remote servers; the session bearer is sealed.
registerJoinedServerCommands(core, secrets);
// Spec file 03 row 084 (AUD-03-084-B): personal vault commands; lists are redacted.
registerVaultCommands(core, secrets);
// Spec file 03 row 085 (AUD-03-085-B): external password-manager connector slots; tokens are sealed.
registerConnectorCommands(core, secrets);
// Spec file 03 row 088 (AUD-03-088-B): mail accounts; passwords are sealed and never listed.
registerMailAccountCommands(core, secrets);
// Spec file 03 row 163 (AUD-03-080-B): MCP connection list; tokens and secrets are never returned.
registerMcpConnectionCommands(core, secrets);
registerRunner(core, secrets, runtime);
registerAdapters(core, secrets);
const depth = new Depth(core, runtime);
const mail = new MailService(core, secrets, depth);
registerCustomers(core);
registerLocalCatalog(core);
const messaging = new Messaging(core, secrets);
const operations = new Operations(core);
const push = new PushService(core, secrets);
const extension = new ExtensionService(core);
const routineDepth = new RoutineDepth(core);
runtime.onComplete = (d, text) => {
  routineDepth.complete(d, text);
  const finalized = core.getDelivery(d.id);
  void push.completed(finalized);
  if (!finalized.suppressNotification) void messaging.complete(finalized, text);
  if (d.status === 'complete' && core.store.get<any>('agents', d.agentId)?.reviewAfterTurns)
    void core.execute('agent.review', { agentId: d.agentId }).catch(() => {});
};
const routines = new Routines(core);
// Spec file 01, section 6.1 row 7: loopback calendar feed of enabled routines; the secret is per process (encrypted persistence not built).
const calendarFeed = await startCalendarFeedServer({
  secret: feedPathSecret(),
  routines: () =>
    core.store
      .all<Routine>('routines')
      .filter((r) => r.enabled)
      .map((r) => ({ id: r.id, title: r.name, start: r.nextRun, durationMs: 0 })),
});
registerKnowledge(core, secrets);
const browser = new BrowserService(core, secrets);
const workflows = new Workflows(core, runtime);
registerSettings(core);
registerSkillBundles(core);
registerBackup(core);
registerDiagnostics(core);
registerOrganization(core);
registerMcp(core, secrets);
registerMcpOAuth(core, secrets);
// AUD-00-046-B: welcome-back discovery searches the folder that holds the data directory.
registerWorkspaceDiscovery(core, [dirname(dir)]);
// AUD-03-020-C: offline clients reconcile deleted messages through thread.deletions.
registerThreadDeletions(core);
const webFeatures = registerWebFeatures(core, secrets);
registerUserState(core);
registerTeamDepth(core, currentActor);
const workflowTriggers = new WorkflowTriggers(core, secrets);
// Spec file 00, row 253: new mail is an email event for enabled email triggers.
mail.onNewMessage = (message) => {
  void workflowTriggers.dispatchEmail(message);
};
// Spec file 00, row 253: an accepted chat message is a chat event for enabled chat triggers.
messaging.onMessage = (message) => {
  void workflowTriggers.dispatchChat(message);
};
// Spec file 00, row 253: branch pushes of the watched repositories (source hosting connector) are offered to repository triggers.
// The poll interval is a decision: the spec names none. With no connector saved the watch makes no request.
const REPOSITORY_POLL_MS = 300_000;
const repositoryWatch = new RepositoryWatch({
  store: core.store,
  secrets,
  triggers: workflowTriggers,
  fetch,
});
const stopRepositoryWatch = repositoryWatch.start(REPOSITORY_POLL_MS, (message) =>
  writeLogLine(JSON.stringify({ event: 'repository-watch-error', message })),
);
const app = express();
const token = randomBytes(32).toString('hex');
writeFileSync(safePath(dir, 'api-token'), token, { mode: 0o600 });
app.disable('x-powered-by');
// Public liveness only, no protected state; usable by container bridge health probes.
app.get('/healthz', (_req, res) => res.json({ ok: true }));
app.use((req, res, next) => {
  if (
    !remoteAccessAllowed({
      host: req.get('host') || '',
      address: req.socket.remoteAddress || '',
      forwardedProto: req.get('x-forwarded-proto') || '',
    })
  ) {
    res.status(403).json({
      error: 'Remote access requires a fixed HTTPS public origin and a trusted TLS proxy',
    });
    return;
  }
  next();
});
extension.routes(app);
messaging.routes(app);
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (process.env.AGENTDESK_LOG_REQUESTS === '1')
      writeLogLine(
        logRecord('request', {
          status: res.statusCode,
          method: req.method,
          durationMs: Date.now() - start,
        }),
      );
  });
  next();
});
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  if (process.argv.includes('--production'))
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
    );
  if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
  next();
});
app.post(
  '/hooks/:id',
  express.raw({ type: 'application/json', limit: '16kb' }),
  async (req, res) => {
    try {
      res.json({
        result: await workflowTriggers.signedWebhook(
          String(req.params.id),
          req.get('x-webhook-timestamp') || '',
          req.get('x-webhook-delivery') || '',
          req.get('x-webhook-signature') || '',
          Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
        ),
      });
    } catch (e) {
      res.status(403).json({ error: publicMessage(e) });
    }
  },
);
app.get('/published/:token/*path', (req, res) => {
  try {
    const path = Array.isArray(req.params.path)
      ? req.params.path.join('/')
      : String(req.params.path || 'index.html');
    const file = webFeatures.site(String(req.params.token), path);
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; sandbox; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.type(file.type).send(file.content);
  } catch {
    res.status(404).type('text/plain').send('Site unavailable');
  }
});
app.get('/feeds/routines/:id/:token', (req, res) => {
  try {
    res
      .type('text/calendar')
      .attachment('routines.ics')
      .send(
        routineDepth.calendar(
          String(req.params.id),
          String(req.params.token).replace(/\.ics$/, ''),
        ),
      );
  } catch {
    res.status(403).json({ error: 'Invalid routine feed credential' });
  }
});
app.post('/routine-hooks/:id', express.json({ limit: '4kb' }), async (req, res) => {
  try {
    res.json({
      result: await routineDepth.webhook(
        String(req.params.id),
        req.get('x-webhook-token') || '',
        req.body?.requestId || '',
      ),
    });
  } catch {
    res.status(403).json({ error: 'Invalid routine webhook request' });
  }
});
const auth = new Auth(core, token);
app.use('/api', auth.boundary);
const gateway = new CommandGateway(core, secrets);
app.use(express.json({ limit: '64mb' }));
app.post('/api/auth/:action', async (req, res) => {
  try {
    await auth.route(String(req.params.action), req, res);
  } catch (e) {
    res.status(e instanceof AccessError ? e.status : 400).json({ error: publicMessage(e) });
  }
});
app.post('/api/team/:action', (req, res) => {
  try {
    res.json({ result: auth.team(res.locals.identity, String(req.params.action), req.body) });
  } catch (e) {
    res.status(e instanceof AccessError ? e.status : 400).json({ error: publicMessage(e) });
  }
});
app.get('/api/metrics', (_req, res) => {
  if (res.locals.identity?.role !== 'owner') {
    res.status(403).json({ error: 'Owner role required' });
    return;
  }
  res.json(operations.status());
});
app.get('/api/schema', (_req, res) =>
  res.json(
    Object.fromEntries(
      Object.entries(commandSchemas).map(([name, schema]) => [
        name,
        z.toJSONSchema(schema, { io: 'input' }),
      ]),
    ),
  ),
);
app.get('/api/files/:messageId/:index', (req, res) => {
  try {
    const actor = res.locals.identity as Identity;
    const file = downloadAttachment({
      db: core.store.db,
      actor,
      find: (id) => auth.snapshot(actor).messages.find((m) => m.id === id),
      messageId: String(req.params.messageId),
      index: Number(req.params.index),
    });
    res.type('application/octet-stream').attachment(file.name).send(file.bytes);
  } catch (error) {
    res.status(404).json({
      error: error instanceof PublicError ? error.message : 'File unavailable',
    });
  }
});
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/mcp/oauth/callback', async (req, res) => {
  try {
    if (res.locals.identity?.role !== 'owner') throw new AccessError('Owner role required');
    await core.execute('mcp.oauthfinish', { state: req.query.state, code: req.query.code });
    res
      .type('text/plain')
      .send('MCP account connected. Return to the workspace and refresh accounts.');
  } catch {
    res
      .status(400)
      .type('text/plain')
      .send('MCP sign-in failed or expired. Start again from the owner workspace.');
  }
});
app.post('/api/command', async (req, res) => {
  try {
    const actor = res.locals.identity as Identity;
    auth.authorize(actor, req.body?.command, req.body?.input || {});
    if (req.body?.command === 'workspace.snapshot') {
      res.json({ result: auth.snapshot(actor) });
      return;
    }
    const out = await actors.run(actor, () =>
      gateway.execute(
        req.body?.command,
        req.body?.input ?? {},
        req.body?.requestId ? actor.id + '-' + req.body.requestId : undefined,
      ),
    );
    auth.audit(res.locals.identity, req.body.command);
    res.json({ result: out ?? null });
  } catch (e: any) {
    if (e instanceof AccessError)
      auth.audit(
        res.locals.identity,
        String(req.body?.command || 'command').slice(0, 100),
        '',
        'denied',
      );
    res.status(e instanceof AccessError ? e.status : e.name === 'ZodError' ? 400 : 422).json({
      error:
        e.name === 'ZodError'
          ? 'Invalid input. Check the highlighted values and try again.'
          : publicMessage(e),
        ...(storageAlertCode(e) ? { code: storageAlertCode(e) } : {}),
    });
  }
});
let streams = 0;
app.get('/api/events', (req, res) => {
  if (streams >= 8) {
    res.status(429).json({ error: 'Too many event streams' });
    return;
  }
  streams++;
  core.events.setMaxListeners(12);
  // The keep-alive is a `ping` the client ignores (Batch 25 K3); only `change` refetches.
  openEventStream(req, res, { events: core.events, resolve: () => auth.resolve(req) });
  req.on('close', () => {
    streams--;
  });
});
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});
if (process.argv.includes('--production')) {
  app.use(express.static(resolve('dist')));
  app.get('/{*path}', (_req, res) => res.sendFile(resolve('dist/index.html')));
}
app.use((err: any, _req: any, res: any, _next: any) => {
  res
    .status(err.status || 500)
    .json({ error: err.status === 413 ? 'Request too large' : 'Request could not be processed' });
});
const server = app.listen(
  Number(process.env.PORT ?? 3001),
  process.env.AGENTDESK_BIND_HOST || '0.0.0.0',
  () => {
    writeLogLine(JSON.stringify({ event: 'ready', port: (server.address() as any)?.port }));
    // AUD-03-072-C: the boot reached running, so the start count resets on disk.
    bootReachedRunning(startAttemptsFile, bootVersion);
    clearHaltMarker(join(dir, 'start-halt.json'));
  },
);
// Spec file 00 row 245 (AUD-00-245-J): the phone link state, pairing commands and WebSocket bridge.
const phoneLink = attachPhoneLink(server, core, secrets);
// Spec file 00 row 656 (AUD-00-239-E): the password-manager handoff socket; its pointer file lives in the data folder.
// A long data folder can exceed the socket path limit; the handoff is then unavailable, and the app still starts.
const handoffPipe = await startHandoffPipe({ dataDir: dir, extension, store: core.store, secrets }).catch((error: Error) => {
  writeLogLine(JSON.stringify({ event: 'handoff-pipe-unavailable', message: error.message }));
  return { close: async () => {} };
});
let closing = false;
const shutdown = async () => {
  if (closing) return;
  closing = true;
  // AUD-01-007-C: a normal quit records session-end in the run marker before the database closes.
  runMarker.quit('session-end');
  retentionScheduler.stop();
  writeLogLine(logRecord('shutdown'));
  // Spec file 01, section 8.9: priority-ordered teardown; the database closes last.
  const teardown = new TeardownRegistry();
  // Spec file 01 section 8.9, priority 8.5: the Stall Stack Worker stops before the resource monitor.
  teardown.register(8.5, 'Stall Stack Worker', async () => (await stallMonitor).close());
  registerShutdownSteps(teardown, {
    stopResourceMonitor,
    browserClose: () => browser.close(),
    messagingClose: async () => {
      await phoneLink.close();
      messaging.close();
    },
    serverClose: async () => {
      server.close();
      server.closeAllConnections();
      await handoffPipe.close();
    },
    calendarFeedClose: () => calendarFeed.close(),
    routinesClose: () => routines.close(),
    workflowTriggersClose: () => {
      stopRepositoryWatch();
      workflowTriggers.close();
    },
    workflowsClose: () => workflows.close(),
    mailClose: () => mail.close(),
    runtimeClose: () => runtime.close(),
    runtimeSettle: async () => {
      await Promise.all([runtime.settle(), depth.settle()]);
    },
    depthClose: () => depth.close(),
    operationsClose: () => operations.close(),
    stopProcesses: () => stopProcesses(),
    stopWalCheckpoints: async () => {
      stopWalCheckpoints();
      await walCheckpoints.stop();
    },
    closeStore: () => {
      core.store.close();
    },
  });
  await teardown.run();
  // Spec file 04 (AUD-04-019-A): POSIX watchdog armed at the teardown commit point.
  armCleanExitWatchdog({ platform: process.platform, pid: process.pid, dataDir: dir, handles: () => process.getActiveResourcesInfo() });
  process.exit();
};
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
