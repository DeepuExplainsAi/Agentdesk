import { agentAccessLevel } from './request-context';
import { recordAudit } from './audit';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { RequestHandler, Request, Response } from 'express';
import type { Core } from './core';
import { uid } from './core';
import { WindowLimit } from './api-security';
import { PublicError } from './public-error';
import { IpLoginLimiter } from './ip-login-limiter';
const scrypt = promisify(scryptCallback);
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const random = () => randomBytes(32).toString('hex');
export type Role = 'owner' | 'admin' | 'member' | 'read-only';
export type User = {
  id: string;
  email: string;
  role: Role;
  agentIds: string[];
  agentAccess?: Record<string, 'none' | 'view' | 'chat' | 'manage'>;
  password: string;
  disabled: boolean;
  createdAt: number;
};
export type Identity = Pick<User, 'id' | 'email' | 'role' | 'agentIds' | 'agentAccess'> & {
  sessionId?: string;
  csrf?: string;
  local?: boolean;
};
type Session = {
  device?: string;
  createdAt?: number;
  id: string;
  userId: string;
  csrf: string;
  expiresAt: number;
};
const credentials = z.object({
  email: z
    .email()
    .max(254)
    .transform((s) => s.toLowerCase()),
  password: z.string().min(12).max(256),
});
const publicUser = ({ id, email, role, agentIds, agentAccess }: User | Identity): Identity => ({
  id,
  email,
  role,
  agentIds,
  agentAccess,
});
export class AccessError extends PublicError {
  constructor(
    message: string,
    readonly status = 403,
  ) {
    super(message);
  }
}
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${key.toString('hex')}`;
}
export async function passwordMatches(password: string, encoded: string) {
  const [, salt, value] = encoded.split(':');
  const key = (await scrypt(password, salt || 'invalid-salt', 64)) as Buffer;
  const expected = Buffer.from(value || '', 'hex');
  return expected.length === key.length && timingSafeEqual(key, expected);
}
const cookie = (req: Request) =>
  req
    .get('cookie')
    ?.split(/;\s*/)
    .find((c) => c.startsWith('agentdesk_session='))
    ?.slice(18) || '';
export class Auth {
  private reads = new WindowLimit(2400);
  private writes = new WindowLimit(600);
  constructor(
    readonly core: Core,
    readonly localToken: string,
  ) {
    core.authorizeQueued = (actor, command, input) => {
      if (actor.local) return this.authorize(actor, command, input);
      // A queued request's AsyncLocalStorage identity is only an admission-time snapshot.
      const user = this.user(actor.id);
      const row = actor.sessionId
        ? this.store.db.prepare('SELECT data FROM auth_sessions WHERE id=?').get(actor.sessionId)
        : undefined;
      const session: Session | undefined = row ? JSON.parse(row.data as string) : undefined;
      if (
        !user ||
        user.disabled ||
        !session ||
        session.userId !== user.id ||
        session.expiresAt <= Date.now()
      )
        throw new AccessError('Session or access revoked');
      this.authorize({ ...actor, ...publicUser(user) }, command, input);
    };
  }
  get store() {
    return this.core.store;
  }
  configured() {
    return !!this.store.db.prepare('SELECT id FROM auth_users LIMIT 1').get();
  }
  user(id: string): User | undefined {
    const row = this.store.db.prepare('SELECT data FROM auth_users WHERE id=?').get(id);
    return row ? JSON.parse(row.data as string) : undefined;
  }
  users(): Identity[] {
    return this.store.db
      .prepare('SELECT data FROM auth_users ORDER BY id')
      .all()
      .map((r) => publicUser(JSON.parse(r.data as string)));
  }
  save(user: User) {
    this.store.db
      .prepare(
        'INSERT INTO auth_users VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,data=excluded.data',
      )
      .run(user.id, user.email, JSON.stringify(user));
  }
  audit(actor: Identity | undefined, action: string, target = '', outcome = 'ok') {
    recordAudit(this.store.db, {
      actor: actor?.id || 'anonymous',
      surface: 'account',
      action,
      target,
      decision: 'none',
      outcome,
    });
  }
  resolve(req: Request): Identity | undefined {
    const bearer = req.get('authorization')?.replace(/^Bearer /, '');
    // Explicit host-owned CLI credential, never issued to web clients. No setup bypass.
    if (this.configured() && bearer && hash(bearer) === hash(this.localToken))
      return { id: 'local-cli', email: 'Local CLI', role: 'owner', agentIds: [], local: true };
    const token = cookie(req);
    if (!token || token.length !== 64) return;
    const row = this.store.db.prepare('SELECT data FROM auth_sessions WHERE id=?').get(hash(token));
    if (!row) return;
    const session: Session = JSON.parse(row.data as string);
    if (session.expiresAt < Date.now()) {
      this.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(session.id);
      return;
    }
    const user = this.user(session.userId);
    if (!user || user.disabled) return;
    return { ...publicUser(user), sessionId: session.id, csrf: session.csrf };
  }
  issue(req: Request, res: Response, user: User) {
    const old = this.resolve(req);
    if (old?.sessionId)
      this.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(old.sessionId);
    this.store.db.prepare('DELETE FROM auth_sessions WHERE expires_at<?').run(Date.now());
    const token = random(),
      session: Session = {
        id: hash(token),
        userId: user.id,
        device: (req.get('user-agent') || 'Host client').slice(0, 160),
        createdAt: Date.now(),
        csrf: random(),
        expiresAt: Date.now() + 43200000,
      };
    this.store.db
      .prepare('INSERT INTO auth_sessions VALUES(?,?,?)')
      .run(session.id, session.expiresAt, JSON.stringify(session));
    // Spec file 04, section 4: up to 10 concurrent sessions per member; drop the oldest beyond that.
    const mine = (
      this.store.db.prepare('SELECT id,data FROM auth_sessions').all() as { id: string; data: string }[]
    )
      .map((row) => ({ id: row.id, s: JSON.parse(row.data) as Session }))
      .filter((row) => row.s.userId === user.id)
      .sort((a, b) => (a.s.createdAt ?? 0) - (b.s.createdAt ?? 0));
    for (const row of mine.slice(0, Math.max(0, mine.length - 10)))
      this.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(row.id);
    res.cookie('agentdesk_session', token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure || req.get('x-forwarded-proto') === 'https',
      path: '/api',
      maxAge: 43200000,
    });
    res.json({ user: publicUser(user), csrf: session.csrf, setupRequired: false });
  }
  boundary: RequestHandler = (req, res, next) => {
    const host = req.get('host') || '';
    const allowed = process.env.AGENTDESK_PUBLIC_ORIGIN;
    const expected =
      allowed || `${req.get('x-forwarded-proto') === 'https' ? 'https' : 'http'}://${host}`;
    if (
      allowed
        ? new URL(allowed).host !== host
        : !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
          !/^\d+-[a-zA-Z0-9-]+\.e2b\.app$/.test(host)
    ) {
      res.status(403).json({ error: 'Host not allowed' });
      return;
    }
    if (
      (req.get('origin') && req.get('origin') !== expected) ||
      req.get('sec-fetch-site') === 'cross-site'
    ) {
      res.status(403).json({ error: 'Origin not allowed' });
      return;
    }
    if (!(req.method === 'GET' ? this.reads : this.writes).take()) {
      res.status(429).json({ error: 'Request limit reached. Try again shortly.' });
      return;
    }
    const write = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if (
      write &&
      (!req.is('application/json') || (!req.get('origin') && !req.get('authorization')))
    ) {
      res.status(403).json({ error: 'Same-origin JSON required' });
      return;
    }
    const identity = this.resolve(req);
    res.locals.identity = identity;
    if (req.method === 'GET' && req.path === '/session') {
      res.json({
        user: identity ? publicUser(identity) : null,
        csrf: identity?.csrf,
        setupRequired: !this.configured(),
      });
      return;
    }
    if (
      ['/auth/setup', '/auth/login', '/auth/accept'].includes(req.path) &&
      req.method === 'POST'
    ) {
      next();
      return;
    }
    if (!identity) {
      res.status(401).json({ error: 'Sign in required' });
      return;
    }
    if (write && !identity.local && req.get('x-csrf-token') !== identity.csrf) {
      res.status(403).json({ error: 'CSRF token required' });
      return;
    }
    next();
  };
  /** One shared persistent lockout bucket prevents spoofed IP/header bypasses. */
  attempt() {
    const now = Date.now();
    const row = this.store.get<any>('authLimits', 'login') || { id: 'login', start: now, count: 0 };
    if (now - row.start > 60000) {
      row.start = now;
      row.count = 0;
    }
    row.count++;
    this.store.put('authLimits', row);
    if (row.count > 120) throw new AccessError('Too many sign-in attempts. Try again shortly.');
  }
  /** Spec file 01, row 1: sign-in failures per socket address (never a forwarded header). */
  private readonly ipLogins = new IpLoginLimiter();
  async route(action: string, req: Request, res: Response) {
    const actor = res.locals.identity as Identity | undefined;
    if (action === 'setup' || action === 'login' || action === 'accept') {
      this.attempt();
      const input = credentials.parse(req.body);
      const ip = req.socket?.remoteAddress || 'unknown';
      if (action === 'login' && this.ipLogins.isBlocked(ip, Date.now()))
        throw new AccessError('Too many failed sign-ins from this address. Try again in 15 minutes.');
      if (action === 'setup') {
        if (this.configured()) throw new AccessError('Owner already configured');
        const password = await passwordHash(input.password);
        const user: User = {
          id: uid('user'),
          email: input.email,
          password,
          role: 'owner',
          agentIds: [],
          disabled: false,
          createdAt: Date.now(),
        };
        this.store.transaction(() => {
          if (this.configured()) throw new AccessError('Owner already configured');
          this.save(user);
          this.audit(user, 'auth.setup');
        });
        this.issue(req, res, user);
        return;
      }
      if (action === 'accept') {
        const token = z.string().length(64).parse(req.body.token);
        const invite = this.store.get<any>('authInvites', hash(token));
        if (!invite || invite.used || invite.expiresAt < Date.now() || invite.email !== input.email)
          throw new AccessError('Invitation invalid or expired');
        const password = await passwordHash(input.password);
        const user: User = {
          id: uid('user'),
          email: input.email,
          password,
          role: invite.role,
          agentIds: invite.agentIds,
          agentAccess: invite.agentAccess,
          disabled: false,
          createdAt: Date.now(),
        };
        this.store.transaction(() => {
          const current = this.store.get<any>('authInvites', invite.id);
          if (current?.used) throw new AccessError('Invitation already used');
          // Spec file 04, section 4: up to 100 members per team server.
          const members = (
            this.store.db.prepare('SELECT COUNT(*) AS n FROM auth_users').get() as { n: number }
          ).n;
          if (members >= 100) throw new AccessError('Team member limit reached');
          this.save(user);
          this.store.put('authInvites', { ...invite, used: true });
          this.audit(user, 'auth.invitation.accept');
        });
        this.issue(req, res, user);
        return;
      }
      const failureId = 'failure-' + hash(input.email);
      const failure = this.store.get<any>('authLimits', failureId);
      if (failure && failure.until > Date.now() && failure.count >= 10)
        throw new AccessError('Too many failed sign-ins. Try again in 15 minutes.');
      const row = this.store.db
        .prepare('SELECT data FROM auth_users WHERE email=?')
        .get(input.email);
      const user: User | undefined = row ? JSON.parse(row.data as string) : undefined;
      // Hash even unknown users; bounded generic error does not enumerate accounts.
      const valid = await passwordMatches(input.password, user?.password || 'scrypt:unregistered:');
      if (!user || user.disabled || !valid) {
        this.store.put('authLimits', {
          id: failureId,
          count: failure?.until > Date.now() ? failure.count + 1 : 1,
          until: Date.now() + 900000,
        });
        this.ipLogins.recordFailure(ip, Date.now());
        this.audit(undefined, 'auth.login', '', 'denied');
        throw new AccessError('Email or password incorrect, or account unavailable');
      }
      this.store.remove('authLimits', failureId);
      this.ipLogins.recordSuccess(ip);
      this.audit(user, 'auth.login');
      this.issue(req, res, user);
      return;
    }
    if (!actor) throw new AccessError('Sign in required');
    if (action === 'sessions') {
      res.json({
        sessions: this.store.db
          .prepare('SELECT data FROM auth_sessions')
          .all()
          .map((r) => JSON.parse(r.data as string))
          .filter((r) => r.userId === actor.id)
          .map((r) => ({
            id: r.id,
            expiresAt: r.expiresAt,
            current: r.id === actor.sessionId,
            device: r.device || 'Browser session',
            createdAt: r.createdAt,
          })),
      });
      return;
    }
    if (action === 'revoke-session') {
      const input = z.object({ id: z.string().max(200) }).parse(req.body);
      const row = this.store.db.prepare('SELECT data FROM auth_sessions WHERE id=?').get(input.id);
      if (!row || JSON.parse(row.data as string).userId !== actor.id)
        throw new AccessError('Session not found');
      this.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(input.id);
      this.audit(actor, 'auth.revoke-session');
      res.json({ ok: true });
      return;
    }
    if (action === 'logout-everywhere') {
      this.revoke(actor.id);
      this.audit(actor, 'auth.logout-everywhere');
      res.clearCookie('agentdesk_session', { path: '/api', sameSite: 'strict' });
      res.json({ ok: true });
      return;
    }
    if (action === 'logout') {
      if (actor.sessionId)
        this.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(actor.sessionId);
      res.clearCookie('agentdesk_session', { path: '/api', sameSite: 'strict' });
      this.audit(actor, 'auth.logout');
      res.json({ ok: true });
      return;
    }
    if (action === 'password') {
      const input = z
        .object({ currentPassword: z.string().max(256), password: z.string().min(12).max(256) })
        .parse(req.body);
      const user = this.user(actor.id);
      if (!user || !(await passwordMatches(input.currentPassword, user.password)))
        throw new AccessError('Current password incorrect');
      user.password = await passwordHash(input.password);
      this.store.transaction(() => {
        this.save(user);
        this.revoke(user.id);
        this.audit(actor, 'auth.password');
      });
      this.issue(req, res, user);
      return;
    }
    throw new AccessError('Unknown authentication action');
  }
  revoke(userId: string) {
    for (const row of this.store.db.prepare('SELECT id,data FROM auth_sessions').all())
      if (JSON.parse(row.data as string).userId === userId)
        this.store.db.prepare('DELETE FROM auth_sessions WHERE id=?').run(row.id);
  }
  admin(actor: Identity) {
    if (!['owner', 'admin'].includes(actor.role))
      throw new AccessError('Administrator role required');
  }
  team(actor: Identity, action: string, input: any) {
    this.admin(actor);
    if (action === 'list')
      return {
        users: this.users(),
        audit: this.store.db
          .prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 200')
          .all(),
      };
    if (action === 'invite') {
      const value = z
        .object({
          email: z
            .email()
            .max(254)
            .transform((s) => s.toLowerCase()),
          role: z.enum(['admin', 'member', 'read-only']),
          agentIds: z.array(z.string().max(120)).max(500),
          agentAccess: z
            .record(z.string().max(120), z.enum(['none', 'view', 'chat', 'manage']))
            .refine((v) => Object.keys(v).length <= 500)
            .optional(),
          hours: z.number().min(1).max(168).default(24),
        })
        .parse(input);
      if (value.role === 'admin' && actor.role !== 'owner')
        throw new AccessError('Only owner can invite administrators');
      for (const id of new Set([...value.agentIds, ...Object.keys(value.agentAccess || {})])) {
        this.core.require('agents', id);
        if (this.access(actor, id) === 'none') throw new AccessError('Not found', 404);
        if (actor.role !== 'owner' && this.access(actor, id) !== 'manage')
          throw new AccessError('Manage permission required to change agent grants');
      }
      // Spec file 04, section 4: up to 100 active invitations in total. Used or expired rows do not count.
      const now = Date.now();
      const active = this.store
        .all<any>('authInvites')
        .filter((invite) => !invite.used && invite.expiresAt >= now).length;
      if (active >= 100)
        throw new PublicError('Invitation limit reached. Wait for an open invitation to expire or be used.');
      const token = random(),
        expiresAt = now + value.hours * 3600000;
      this.store.put('authInvites', { ...value, id: hash(token), expiresAt, used: false });
      this.audit(actor, 'team.invite', value.email);
      return { token, expiresAt };
    }
    // Spec file 04, section 4: maximum 5 simultaneous permanent invite links. Unbound, no expiry, revoked by id.
    if (action === 'permanentLink') {
      const value = z.object({ role: z.enum(['member', 'read-only']) }).parse(input);
      const open = this.store
        .all<any>('authInvites')
        .filter((invite) => invite.permanent && !invite.revoked).length;
      if (open >= 5)
        throw new PublicError('Permanent invitation link limit reached (5). Revoke one first.');
      const token = random();
      const id = hash(token);
      this.store.put('authInvites', {
        id,
        permanent: true,
        revoked: false,
        role: value.role,
        agentIds: [],
        used: false,
        expiresAt: null,
        createdAt: Date.now(),
      });
      this.audit(actor, 'team.permanentLink', id);
      return { id, token };
    }
    if (action === 'revokePermanentLink') {
      const { id } = z.object({ id: z.string().length(64) }).parse(input);
      const row = this.store.get<any>('authInvites', id);
      if (!row || !row.permanent) throw new AccessError('Not found', 404);
      this.store.put('authInvites', { ...row, revoked: true });
      this.audit(actor, 'team.revokePermanentLink', id);
      return { id };
    }
    if (action === 'update') {
      const value = z
        .object({
          id: z.string(),
          role: z.enum(['admin', 'member', 'read-only']),
          agentIds: z.array(z.string()).max(500),
          agentAccess: z
            .record(z.string().max(120), z.enum(['none', 'view', 'chat', 'manage']))
            .refine((v) => Object.keys(v).length <= 500)
            .optional(),
          disabled: z.boolean(),
        })
        .parse(input);
      const user = this.user(value.id);
      if (
        !user ||
        user.role === 'owner' ||
        user.id === actor.id ||
        (actor.role !== 'owner' && (user.role === 'admin' || value.role === 'admin'))
      )
        throw new AccessError('Cannot change this account');
      for (const id of new Set([...value.agentIds, ...Object.keys(value.agentAccess || {})])) {
        this.core.require('agents', id);
        if (this.access(actor, id) === 'none') throw new AccessError('Not found', 404);
        if (actor.role !== 'owner' && this.access(actor, id) !== 'manage')
          throw new AccessError('Manage permission required to change agent grants');
      }
      this.save({ ...user, ...value });
      this.revoke(user.id);
      this.audit(actor, 'team.update', user.id);
      this.core.changed();
      return { ok: true };
    }
    throw new AccessError('Unknown team action');
  }
  access(actor: Identity, agentId: string): 'none' | 'view' | 'chat' | 'manage' {
    return agentAccessLevel(actor, agentId);
  }
  visible(actor: Identity, agentId: string) {
    return this.access(actor, agentId) !== 'none';
  }
  snapshot(actor: Identity) {
    const s = this.core.snapshot();
    if (actor.role === 'owner' || (actor.role === 'admin' && !actor.agentAccess)) return s;
    const allowed = (id: string) => this.visible(actor, id);
    s.agents = s.agents.filter((a) => allowed(a.id));
    s.channels = s.channels.filter((c) => c.agentIds.every(allowed));
    s.threads = s.threads.filter((t) => allowed(t.agentId));
    const conversations = new Set([...s.agents, ...s.channels, ...s.threads].map((v) => v.id));
    s.questions = s.questions?.filter(
      (q) => allowed(q.agentId) && conversations.has(q.conversationId),
    );
    s.messages = s.messages.filter(
      (m) =>
        conversations.has(m.conversationId) &&
        (!m.agentId || allowed(m.agentId)) &&
        (!m.fromAgentId || allowed(m.fromAgentId)),
    );
    s.deliveries = s.deliveries.filter(
      (d) =>
        allowed(d.agentId) &&
        conversations.has(d.conversationId) &&
        (!d.sender || allowed(d.sender)),
    );
    s.routines = s.routines.filter((r) => allowed(r.agentId));
    s.memories = s.memories.filter((m) => allowed(m.agentId));
    s.skills = s.skills.filter((k) => k.agentIds.length > 0 && k.agentIds.every(allowed));
    s.folders = [];
    s.workflows = [];
    s.runs = [];
    s.vault = [];
    s.browserTabs = s.browserTabs.filter((t) => allowed(t.agentId));
    s.installations = [];
    return s;
  }
  authorize(actor: Identity, command: string, input: any) {
    if (
      ['team.state', 'team.heartbeat', 'team.send', 'team.typing', 'team.read'].includes(command)
    ) {
      if (
        actor.role === 'read-only' &&
        ['team.send', 'team.typing', 'team.read', 'team.heartbeat'].includes(command)
      )
        throw new AccessError('Read-only account');
      return;
    }
    if (actor.role !== 'owner') {
      const ids = new Set<string>([input.agentId, input.fromId, input.toId].filter(Boolean));
      for (const id of input.agentIds || []) ids.add(id);
      for (const grant of input.grants || []) if (grant.agentId) ids.add(grant.agentId);
      if (input.messageId) {
        const row = this.core.getMessage(input.messageId);
        if (row.agentId) ids.add(row.agentId);
        this.conversation(actor, row.conversationId);
      }
      for (const ref of [input.replyTo, input.sourceMessageId].filter(Boolean)) {
        const row = this.core.getMessage(ref);
        if (row.agentId) ids.add(row.agentId);
        this.conversation(actor, row.conversationId);
      }
      if (input.tabId) ids.add(this.core.require<any>('browserTabs', input.tabId).agentId);
      const collections: Record<string, string> = {
        question: 'questions',
        agent: 'agents',
        browser: 'browserTabs',
        thread: 'threads',
        memory: 'memories',
        routine: 'routines',
        skill: 'skills',
        table: 'tables',
      };
      if (command === 'question.answer')
        this.conversation(
          actor,
          this.core.require<import('../shared/types').AgentQuestion>('questions', input.id)
            .conversationId,
        );
      const collection = collections[command.split('.')[0]];
      if (input.id && collection) {
        const row =
          this.core.store.get<any>(collection, input.id) ||
          (command === 'memory.restore'
            ? this.core.store.get<any>('deletedMemories', input.id)
            : undefined);
        if (collection === 'agents') ids.add(input.id);
        else if (row?.agentId) ids.add(row.agentId);
        for (const id of row?.agentIds || []) ids.add(id);
        for (const grant of row?.grants || []) ids.add(grant.agentId);
      }
      if (
        input.id &&
        (command.startsWith('queue.') ||
          ['delivery.retry', 'delivery.resume', 'delivery.resumeReplies'].includes(command))
      ) {
        const delivery = this.core.getDelivery(input.id);
        ids.add(delivery.agentId);
        this.conversation(actor, delivery.conversationId);
      }
      if (
        input.id &&
        command.startsWith('message.') &&
        command !== 'message.send' &&
        command !== 'message.steer'
      ) {
        const row = this.core.getMessage(input.id);
        if (row.agentId) ids.add(row.agentId);
        // An edit re-enters routing, so every member of the message's channel is checked, as a send is.
        if (command === 'message.edit')
          for (const id of this.store.get<any>('channels', row.conversationId)?.agentIds || [])
            ids.add(id);
      }
      for (const cid of [
        input.conversationId,
        command.startsWith('channel.') ? input.id : undefined,
      ].filter(Boolean)) {
        const row =
          this.core.store.get<any>('channels', cid) || this.core.store.get<any>('threads', cid);
        for (const id of row?.agentIds || (row?.agentId ? [row.agentId] : [cid])) ids.add(id);
      }
      const read =
        /(?:\.list|\.snapshot|\.view|\.search|\.history|\.versions|\.export|\.focus)$/.test(
          command,
        ) ||
        (command === 'table.csv' && input.csv === undefined) ||
        command === 'browser.lessons' ||
        command === 'agent.sideQuestions';
      const manage =
        /^(?:agent\.(?:update|delete|duplicate)|memory\.|routine\.|skill\.|channel\.(?:save|archive)|browser\.(?:profile|session|learnSkill|lesson$)|table\.(?:save|delete))/.test(
          command,
        );
      for (const id of ids) {
        const level = this.access(actor, id);
        if (level === 'none') throw new AccessError('Not found', 404);
        if ((!read && level === 'view') || (manage && level !== 'manage'))
          throw new AccessError(
            actor.role === 'read-only' ? 'Read-only account' : 'Agent permission required',
          );
      }
      if (
        ids.size &&
        manage &&
        [...ids].every((id) => this.access(actor, id) === 'manage') &&
        !command.startsWith('browser.profile')
      )
        return;
    }
    if (
      (['adapter.', 'messaging.', 'operations.', 'extension.', 'push.'].some((p) =>
        command.startsWith(p),
      ) ||
        command.startsWith('runner.') ||
        command.startsWith('mail.') ||
        [
          'depth.list',
          'browser.login',
          'browser.secureInput',
          'browser.loginRequests',
          'browser.openTabs',
          'provider.accounts',
          'provider.accountAdd',
          'provider.accountAssign',
          'provider.preferences',
          'provider.context',
          'provider.modelUse',
          'provider.discover',
          'provider.backups',
          'provider.agentBackups',
          'review.decide',
          'mail.configure',
          'mail.send',
          'mcp.grant',
        ].includes(command)) &&
      actor.role !== 'owner'
    )
      throw new AccessError('Owner role required');
    if (
      (['agent.clearHistory', 'browser.profile'].includes(command) ||
        command.startsWith('terminal.') ||
        command.startsWith('site.') ||
        command.startsWith('storage.') ||
        ['connection.save', 'connection.delete', 'connection.list'].includes(command)) &&
      actor.role !== 'owner'
    )
      throw new AccessError('Owner role required');
    if (command === 'user.preferences' || command === 'help.read') return;
    if (command === 'library.list') {
      if (
        input.agentId &&
        !['owner', 'admin'].includes(actor.role) &&
        !actor.agentIds.includes(input.agentId)
      )
        throw new AccessError('Agent access denied');
      return;
    }
    if (command === 'library.folder' && actor.role !== 'read-only') {
      this.conversation(actor, this.core.getMessage(input.messageId).conversationId);
      return;
    }
    if (
      ['table.list', 'table.rows', 'table.csv', 'connection.invoke'].includes(command) &&
      (actor.role !== 'read-only' ||
        command === 'table.list' ||
        (command === 'table.csv' && input.csv === undefined))
    ) {
      if (
        input.agentId &&
        !['owner', 'admin'].includes(actor.role) &&
        !actor.agentIds.includes(input.agentId)
      )
        throw new AccessError('Agent access denied');
      return;
    }
    if (command.startsWith('mcp.') && actor.role !== 'owner')
      throw new AccessError('Only the owner can configure or approve host MCP processes');
    if (['owner', 'admin'].includes(actor.role)) return;
    if (command === 'workspace.snapshot' || command === 'team.capabilities') return;
    const read = new Set([
      'browser.view',
      'browser.snapshot',
      'browser.focus',
      'browser.lessons',
      'message.search',
      'agent.sideQuestions',
    ]);
    if (actor.role === 'read-only' && !read.has(command))
      throw new AccessError('Read-only account');
    const allowed = new Set([
      'question.answer',
      'agent.question',
      'agent.sideQuestions',
      'message.send',
      'message.search',
      'delivery.retry',
      'delivery.resume',
      'delivery.resumeReplies',
      'channel.summarize',
      'message.steer',
      'message.react',
      'message.pin',
      'message.delete',
      'message.edit',
      'queue.update',
      'queue.delete',
      'agent.interrupt',
      'conversation.activity.stopbackground',
      'thread.create',
      'thread.update',
      'thread.delete',
      'agent.message',
      'memory.save',
      'memory.delete',
      'browser.open',
      'browser.view',
      'browser.lessons',
      'browser.snapshot',
      'browser.focus',
      'browser.agentAction',
      'browser.agentClose',
      'browser.replaySkill',
      'browser.navigate',
      'browser.close',
      'browser.action',
      'browser.takeover',
    ]);
    if (!allowed.has(command)) throw new AccessError('Administrator role required');
    const agentIds: string[] = [];
    if (input.agentId) agentIds.push(input.agentId);
    if (input.fromId) agentIds.push(input.fromId);
    if (input.toId) agentIds.push(input.toId);
    if (input.id) {
      if (command.startsWith('message.')) {
        const m = this.core.getMessage(input.id);
        if (m.agentId) agentIds.push(m.agentId);
        this.conversation(actor, m.conversationId);
      } else if (
        command.startsWith('queue.') ||
        ['delivery.retry', 'delivery.resume', 'delivery.resumeReplies'].includes(command)
      ) {
        const d = this.core.getDelivery(input.id);
        agentIds.push(d.agentId);
        this.conversation(actor, d.conversationId);
      } else if (command === 'question.answer') {
        const question = this.core.require<import('../shared/types').AgentQuestion>(
          'questions',
          input.id,
        );
        agentIds.push(question.agentId);
        this.conversation(actor, question.conversationId);
      } else if (command.startsWith('thread.'))
        agentIds.push(this.core.require<any>('threads', input.id).agentId);
      else if (command.startsWith('browser.'))
        agentIds.push(this.core.require<any>('browserTabs', input.id).agentId);
      else if (command.startsWith('memory.'))
        agentIds.push(this.core.require<any>('memories', input.id).agentId);
      else if (command === 'channel.summarize') {
        this.conversation(actor, input.id);
        agentIds.push(this.core.require<any>('channels', input.id).leadId);
      } else if (command === 'agent.interrupt') agentIds.push(input.id);
    }
    if (input.conversationId) this.conversation(actor, input.conversationId);
    // Conversation-scoped commands with no agent input are checked by conversation access alone.
    if (command === 'conversation.activity.stopbackground') return;
    if (!agentIds.length || agentIds.some((id) => !this.visible(actor, id)))
      throw new AccessError('Agent access denied');
    if (input.sourceMessageId) {
      const m = this.core.getMessage(input.sourceMessageId);
      this.conversation(actor, m.conversationId);
    }
    if (input.replyTo) {
      const m = this.core.getMessage(input.replyTo);
      this.conversation(actor, m.conversationId);
    }
  }
  private conversation(actor: Identity, id: string) {
    const channel = this.store.get<any>('channels', id),
      thread = this.store.get<any>('threads', id);
    const ids = channel?.agentIds || [thread?.agentId || id];
    if (ids.some((a: string) => !this.visible(actor, a))) throw new AccessError('Not found', 404);
  }
}
