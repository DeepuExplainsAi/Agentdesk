import type { RequestHandler } from 'express';
import { timingSafeEqual, createHmac, randomBytes } from 'node:crypto';
import type { Core } from './core';
import type { Secrets } from './secrets';
import { PublicError } from './public-error';
export class WindowLimit {
  private start = 0;
  private count = 0;
  constructor(
    readonly max: number,
    readonly interval = 60000,
  ) {}
  take(now = Date.now()) {
    if (now - this.start >= this.interval) {
      this.start = now;
      this.count = 0;
    }
    return ++this.count <= this.max;
  }
}
/** Global quotas intentionally cannot be bypassed by spoofing X-Forwarded-For. */
export function apiBoundary(token: string): RequestHandler {
  const session = new WindowLimit(300),
    read = new WindowLimit(1200),
    write = new WindowLimit(300);
  return (req, res, next) => {
    const host = req.get('host') || '';
    const protocol = req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
    if (
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
      !/^\d+-[a-zA-Z0-9-]+\.e2b\.app$/.test(host)
    ) {
      res.status(403).json({ error: 'Host not allowed' });
      return;
    }
    const origin = req.get('origin');
    if (origin) {
      try {
        if (new URL(origin).origin !== `${protocol}://${host}`) throw new Error();
      } catch {
        res.status(403).json({ error: 'Origin not allowed' });
        return;
      }
    }
    if (req.get('sec-fetch-site') === 'cross-site') {
      res.status(403).json({ error: 'Cross-site requests refused' });
      return;
    }
    if (req.method === 'GET' && req.path === '/session') {
      if (!session.take()) {
        res.setHeader('Retry-After', '60');
        res.status(429).json({ error: 'Too many session requests' });
        return;
      }
      res.cookie('agentdesk_session', token, {
        httpOnly: true,
        sameSite: 'strict',
        secure: protocol === 'https',
        path: '/api',
      });
      res.json({ mode: 'local-owner' });
      return;
    }
    const bearer = req.get('authorization')?.replace(/^Bearer /, '');
    const provided =
      bearer ||
      req
        .get('cookie')
        ?.split(/;\s*/)
        .find((c) => c.startsWith('agentdesk_session='))
        ?.slice('agentdesk_session='.length) ||
      '';
    const a = Buffer.from(provided),
      b = Buffer.from(token);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Local owner session required' });
      return;
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      if (!req.is('application/json')) {
        res.status(415).json({ error: 'JSON content type required' });
        return;
      }
      if (!bearer && !origin) {
        res.status(403).json({ error: 'Origin required for cookie commands' });
        return;
      }
    }
    if (!(req.method === 'GET' ? read : write).take()) {
      res.setHeader('Retry-After', '60');
      res.status(429).json({ error: 'Request limit reached. Try again shortly.' });
      return;
    }
    next();
  };
}
const reads = new Set([
  'team.state',
  'depth.list',
  'runner.status',
  'workspace.snapshot',
  'workspace.export',
  'workspace.backup',
  'workspace.preview',
  'skill.export',
  'browser.view',
  'browser.snapshot',
  'provider.probe',
  'workflow.versions',
]);
type Receipt = { id: string; fingerprint: string; result: unknown; createdAt: number };
export class CommandGateway {
  private pending = new Map<string, { fingerprint: string; promise: Promise<unknown> }>();
  private active = 0;
  private expensive = 0;
  private key: string;
  constructor(
    readonly core: Core,
    secrets: Secrets,
  ) {
    this.key = secrets.get('command-receipt-key') || randomBytes(32).toString('hex');
    if (!secrets.get('command-receipt-key')) secrets.set('command-receipt-key', this.key);
  }
  async execute(command: string, input: unknown = {}, requestId?: string): Promise<unknown> {
    if (typeof command !== 'string' || command.length > 120)
      throw new PublicError('Invalid command');
    if (
      requestId !== undefined &&
      (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{1,120}$/.test(requestId))
    )
      throw new PublicError('Invalid request id');
    const persistent = !!requestId && !reads.has(command) && command !== 'workflow.trigger';
    const fingerprint = createHmac('sha256', this.key)
      .update(canonical({ command, input }))
      .digest('hex');
    this.prune();
    if (persistent) {
      const seen = this.core.store.get<Receipt>('commandReceipts', requestId!);
      if (seen) {
        if (seen.fingerprint !== fingerprint)
          throw new PublicError('Request id already used with different input');
        return seen.result;
      }
      const pending = this.pending.get(requestId!);
      if (pending) {
        if (pending.fingerprint !== fingerprint)
          throw new PublicError('Request id already used with different input');
        return pending.promise;
      }
    }
    const costly = command.startsWith('browser.') || command === 'provider.probe';
    if (this.active >= 16 || (costly && this.expensive >= 4))
      throw new PublicError('Too many concurrent commands. Try again shortly.');
    this.active++;
    if (costly) this.expensive++;
    const promise = (async () => {
      const result = await this.core.execute(command, input);
      if (persistent)
        this.core.store.put('commandReceipts', {
          id: requestId!,
          fingerprint,
          result: result ?? null,
          createdAt: Date.now(),
        });
      return result;
    })();
    if (persistent) this.pending.set(requestId!, { fingerprint, promise });
    try {
      return await promise;
    } finally {
      this.active--;
      if (costly) this.expensive--;
      if (persistent) this.pending.delete(requestId!);
    }
  }
  private prune() {
    const rows = this.core.store
      .all<Receipt>('commandReceipts')
      .sort((a, b) => a.createdAt - b.createdAt);
    const now = Date.now();
    for (let i = 0; i < rows.length; i++)
      if (rows[i].createdAt < now - 86400000 || i < rows.length - 999)
        this.core.store.remove('commandReceipts', rows[i].id);
  }
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, v]) => JSON.stringify(key) + ':' + canonical(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value) ?? 'null';
}
