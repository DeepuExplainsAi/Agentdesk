import { beforeEach, afterEach, it, expect } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Auth, AccessError, passwordMatches, type Identity } from '../server/auth';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { publicMessage } from '../server/public-error';
let core: Core, auth: Auth, server: Server, base: string, dir: string;
const password = 'fixture-password-123!';
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-auth-'));
  core = new Core(new Store(dir));
  auth = new Auth(core, 'host-only-token');
  const app = express();
  app.use('/api', auth.boundary);
  app.use(express.json());
  app.post('/api/auth/:action', async (req, res) => {
    try {
      await auth.route(String(req.params.action), req, res);
    } catch (e) {
      res.status(e instanceof AccessError ? 403 : 400).json({ error: publicMessage(e) });
    }
  });
  app.post('/api/command', async (req, res) => {
    try {
      auth.authorize(res.locals.identity, req.body.command, req.body.input || {});
      res.json({
        result:
          req.body.command === 'workspace.snapshot'
            ? auth.snapshot(res.locals.identity)
            : await core.execute(req.body.command, req.body.input),
      });
    } catch (e) {
      res.status(403).json({ error: publicMessage(e) });
    }
  });
  app.get('/api/events', (_req, res) => res.json({ ready: true }));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.on('listening', r));
  base = 'http://127.0.0.1:' + (server.address() as any).port;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise<void>((r) => server.close(() => r()));
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});
async function call(path: string, input?: unknown, cookie = '', csrf = '') {
  return fetch(base + '/api/' + path, {
    method: input === undefined ? 'GET' : 'POST',
    headers: {
      Origin: base,
      'Content-Type': 'application/json',
      Cookie: cookie,
      'X-CSRF-Token': csrf,
    },
    body: input === undefined ? undefined : JSON.stringify(input),
  });
}
async function setup() {
  const r = await call('auth/setup', { email: 'owner@example.test', password });
  expect(r.status).toBe(200);
  return { cookie: r.headers.get('set-cookie')!.split(';')[0], ...(await r.json()) };
}
it('has no default owner, requires authentication on protected API routes, and stores only scrypt passwords and hashed sessions', async () => {
  const status = await (await call('session')).json();
  expect(status).toMatchObject({ setupRequired: true, user: null });
  for (const [path, input] of [
    ['command', { command: 'workspace.snapshot' }],
    ['events', undefined],
    ['health', undefined],
    ['team/list', {}],
    ['auth/logout', {}],
    ['unknown', undefined],
  ] as const)
    expect((await call(path, input)).status).toBe(401);
  const s = await setup();
  expect(s.cookie).toContain('agentdesk_session=');
  const user = auth.user(s.user.id)!;
  expect(user.password).not.toContain(password);
  expect(await passwordMatches(password, user.password)).toBe(true);
  const stored = core.store.db.prepare('SELECT data FROM auth_sessions').get()!;
  expect(stored.data).not.toContain(s.cookie.split('=')[1]);
  expect((await call('auth/setup', { email: 'other@example.test', password })).status).toBe(403);
  const snapshot = await call('command', { command: 'workspace.snapshot' }, s.cookie, s.csrf);
  expect(snapshot.status).toBe(200);
});
it('requires CSRF, rotates attacker-chosen/pre-login sessions and revokes logout and password-change sessions', async () => {
  const s = await setup();
  expect(
    (await call('command', { command: 'agent.create', input: { name: 'No' } }, s.cookie)).status,
  ).toBe(403);
  const r = await call(
    'auth/login',
    { email: 'owner@example.test', password },
    'agentdesk_session=' + 'a'.repeat(64),
  );
  const session = await r.json();
  const cookie = r.headers.get('set-cookie')!.split(';')[0];
  expect(cookie).not.toBe(s.cookie);
  expect(cookie).not.toContain('a'.repeat(64));
  expect(
    (
      await call(
        'auth/password',
        { currentPassword: 'wrong', password: 'new-password-12345' },
        cookie,
        session.csrf,
      )
    ).status,
  ).toBe(403);
  const changed = await call(
    'auth/password',
    { currentPassword: password, password: 'new-password-12345' },
    cookie,
    session.csrf,
  );
  expect(changed.status).toBe(200);
  expect(
    (await call('command', { command: 'workspace.snapshot' }, cookie, session.csrf)).status,
  ).toBe(401);
  expect((await call('command', { command: 'workspace.snapshot' }, s.cookie, s.csrf)).status).toBe(
    401,
  );
  const next = await changed.json(),
    nextCookie = changed.headers.get('set-cookie')!.split(';')[0];
  expect((await call('auth/logout', {}, nextCookie, next.csrf)).status).toBe(200);
  expect((await call('health', undefined, nextCookie)).status).toBe(401);
});
it('enforces deny-by-default command roles, per-agent data and indirect conversation references, expiring single-use grants', async () => {
  const s = await setup(),
    owner = s.user as Identity;
  const a = await core.execute('agent.create', { name: 'Allowed' }),
    b = await core.execute('agent.create', { name: 'Private' });
  const channel = await core.execute('channel.save', {
    name: 'private-room',
    agentIds: [a.id, b.id],
    leadId: b.id,
    purpose: '',
  });
  const invite = auth.team(owner, 'invite', {
    email: 'member@example.test',
    role: 'member',
    agentIds: [a.id],
  });
  const accepted = await call('auth/accept', {
    email: 'member@example.test',
    password,
    token: invite.token,
  });
  expect(accepted.status).toBe(200);
  const member = (await accepted.json()).user;
  expect(
    (await call('auth/accept', { email: 'member@example.test', password, token: invite.token }))
      .status,
  ).toBe(403);
  expect(auth.snapshot(member).agents.map((a) => a.id)).toEqual([a.id]);
  expect(auth.snapshot(member).channels).toEqual([]);
  for (const command of [
    'settings.update',
    'workspace.export',
    'agent.create',
    'provider.save',
    'workflow.run',
    'skill.save',
    'workspace.demo',
    'vault.save',
    'unknown.command',
  ])
    expect(() => auth.authorize(member, command, {})).toThrow('Administrator');
  expect(() => auth.team(member, 'list', {})).toThrow('Administrator');
  expect(() => auth.authorize(member, 'message.send', { agentId: b.id })).toThrow();
  expect(() =>
    auth.authorize(member, 'message.send', { agentId: a.id, conversationId: channel.id }),
  ).toThrow();
  expect(() => auth.authorize(member, 'message.send', { agentId: a.id })).not.toThrow();
  expect(() =>
    auth.authorize({ ...member, role: 'read-only' }, 'message.send', { agentId: a.id }),
  ).toThrow('Read-only');
  const expired = auth.team(owner, 'invite', {
    email: 'expired@example.test',
    role: 'member',
    agentIds: [],
  });
  const { createHash } = await import('node:crypto');
  const id = createHash('sha256').update(expired.token!).digest('hex');
  core.store.put('authInvites', { ...core.store.get<any>('authInvites', id), expiresAt: 0 });
  expect(
    (await call('auth/accept', { email: 'expired@example.test', password, token: expired.token }))
      .status,
  ).toBe(403);
  expect(core.store.db.prepare('SELECT COUNT(*) as n FROM audit_log').get()!.n).toBeGreaterThan(2);
});
it('revokes disabled/changed grants immediately and denies foreign Origin even with valid cookie/CSRF', async () => {
  const s = await setup();
  const invite = auth.team(s.user, 'invite', {
    email: 'reader@example.test',
    role: 'read-only',
    agentIds: [],
  });
  const accepted = await call('auth/accept', {
    email: 'reader@example.test',
    password,
    token: invite.token,
  });
  const reader = await accepted.json(),
    cookie = accepted.headers.get('set-cookie')!.split(';')[0];
  auth.team(s.user, 'update', {
    id: reader.user.id,
    role: 'read-only',
    agentIds: [],
    disabled: true,
  });
  expect((await call('health', undefined, cookie)).status).toBe(401);
  const r = await fetch(base + '/api/command', {
    method: 'POST',
    headers: {
      Origin: 'https://foreign.example',
      'Content-Type': 'application/json',
      Cookie: s.cookie,
      'X-CSRF-Token': s.csrf,
    },
    body: JSON.stringify({ command: 'workspace.snapshot' }),
  });
  expect(r.status).toBe(403);
});
it('persists a bounded login lockout without trusting forwarded client addresses', async () => {
  for (let i = 0; i < 120; i++) auth.attempt();
  expect(() => auth.attempt()).toThrow('Too many');
  const another = new Auth(core, 'host-only-token');
  expect(() => another.attempt()).toThrow('Too many');
});
it('upgrades a previous version-one database transactionally and idempotently', () => {
  expect(
    core.store.db
      .prepare('SELECT version FROM migrations ORDER BY version')
      .all()
      .map((v) => v.version),
  ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35]);
  core.store.db.exec(
    'DROP TABLE IF EXISTS thread_read_bookmarks; DROP TRIGGER IF EXISTS thread_messages_search_insert; DROP TRIGGER IF EXISTS thread_messages_search_update; DROP TRIGGER IF EXISTS thread_messages_search_delete; DROP INDEX IF EXISTS provider_history_items_pending; DROP INDEX IF EXISTS provider_history_turns_pending; DROP INDEX IF EXISTS provider_history_jobs_pending; DROP TABLE IF EXISTS provider_history_staging_items; DROP TABLE IF EXISTS provider_history_staging_turns; DROP INDEX IF EXISTS mailbox_deliveries_message; DROP INDEX IF EXISTS mailbox_deliveries_recipient; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS agent_routines_owner; DROP INDEX IF EXISTS agent_waits_agent; DROP INDEX IF EXISTS agent_waits_routine; DROP INDEX IF EXISTS attachment_files_owner; DROP INDEX IF EXISTS attachment_files_owner_attachment; DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=30; DROP TABLE IF EXISTS attachment_files; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=29; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=28; DROP TABLE IF EXISTS agent_routines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=27; DROP TABLE IF EXISTS agent_waits; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=26; DROP TABLE IF EXISTS mailbox_queue_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=25; DROP TABLE IF EXISTS mailbox_idempotency_keys; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=24; DROP TABLE IF EXISTS mailbox_deliveries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=23; DROP TABLE IF EXISTS mailbox_messages; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=22; DROP TABLE IF EXISTS provider_history_import_jobs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=21; DROP TABLE IF EXISTS thread_message_search; DROP TABLE IF EXISTS thread_message_search_map; DROP TABLE IF EXISTS thread_message_search_state; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=20; DROP TABLE IF EXISTS thread_file_touches; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=19; DROP TABLE IF EXISTS thread_read_baselines; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=18; DROP TABLE IF EXISTS thread_event_compactions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=17; DROP TABLE IF EXISTS thread_summaries; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=16; DROP TABLE IF EXISTS thread_activities; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=15; DROP TABLE IF EXISTS agents_projection; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=14; DROP TABLE IF EXISTS turn_executions; DROP TABLE IF EXISTS command_receipts; DROP TABLE IF EXISTS orchestration_events; DROP TABLE IF EXISTS thread_metadata; DROP TABLE IF EXISTS thread_messages; DROP TABLE IF EXISTS provider_sessions; DROP TABLE auth_users; DROP TABLE auth_sessions; DROP TABLE audit_log; DROP TRIGGER IF EXISTS thread_projection_purge_sync; DROP TABLE IF EXISTS thread_projection; DROP TABLE IF EXISTS sync_log; DROP TABLE IF EXISTS file_deletion_outbox; DROP TRIGGER IF EXISTS message_change_insert; DROP TRIGGER IF EXISTS message_change_update; DROP TRIGGER IF EXISTS message_change_delete; DROP TABLE IF EXISTS change_log; DROP TABLE IF EXISTS thread_message_tombstones; DROP TABLE IF EXISTS thread_pinned_messages; DROP TABLE IF EXISTS command_receipts; DROP TABLE IF EXISTS turn_executions; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=13; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=12; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=11; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=10; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=9; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=8; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=7; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version IN (2,3,4,5,6);',
  );
  core.store.put('agents', { id: 'preserved', name: 'Before migration' });
  core.store.close();
  const upgraded = new Store(dir);
  expect(upgraded.get<any>('agents', 'preserved').name).toBe('Before migration');
  expect(upgraded.db.prepare('SELECT COUNT(*) as n FROM auth_users').get()!.n).toBe(0);
  const columns = upgraded.db
    .prepare('PRAGMA table_info(audit_log)')
    .all()
    .map((c) => c.name);
  expect(columns).toEqual(expect.arrayContaining(['surface', 'agent', 'decision', 'args']));
  upgraded.close();
  core = new Core(new Store(dir));
});

it('lists only own device sessions, revokes one device and signs out every remaining device', async () => {
  const s = await setup();
  const login = await call('auth/login', { email: 'owner@example.test', password });
  const deviceCookie = login.headers.get('set-cookie')!.split(';')[0];
  const device = await login.json();
  const list = await (await call('auth/sessions', {}, s.cookie, s.csrf)).json();
  expect(list.sessions).toHaveLength(2);
  expect(list.sessions.filter((r: any) => r.current)).toHaveLength(1);
  expect(JSON.stringify(list)).not.toContain(s.csrf);
  const other = list.sessions.find((r: any) => !r.current);
  expect((await call('auth/revoke-session', { id: other.id }, s.cookie, s.csrf)).status).toBe(200);
  expect((await (await call('session', undefined, deviceCookie)).json()).user).toBe(null);
  expect((await call('auth/logout-everywhere', {}, s.cookie, s.csrf)).status).toBe(200);
  expect((await (await call('session', undefined, s.cookie)).json()).user).toBe(null);
});

it('keeps reach adapters, messaging, operations, extension management and push owner-only', () => {
  const restricted = [
    'provider.accountAdd',
    'provider.accountAssign',
    'provider.preferences',
    'provider.context',
    'provider.modelUse',
    'adapter.list',
    'adapter.inspect',
    'adapter.test',
    'messaging.list',
    'messaging.save',
    'operations.status',
    'operations.backup',
    'extension.code',
    'extension.grant',
    'push.subscribe',
    'push.test',
  ];
  for (const role of ['admin', 'member', 'read-only'] as const)
    for (const command of restricted)
      expect(() =>
        auth.authorize(
          { id: 'fixture', email: 'fixture@example.test', role, agentIds: [] },
          command,
          {},
        ),
      ).toThrow('Owner role required');
});
