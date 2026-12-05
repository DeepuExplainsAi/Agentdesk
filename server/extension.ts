import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import type { Express } from 'express';
import express from 'express';
import { uid, type Core } from './core';
import { actors } from './request-context';
import { PublicError } from './public-error';
import { z } from 'zod';
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
export class ExtensionService {
  constructor(readonly core: Core) {
    core.handlers.set('extension.read', async ({ id, agentId, origin }) => {
      core.require('agents', agentId);
      const d = core.require<any>('extensionDevices', id);
      if (!d.grants.includes(origin) || new URL(origin).origin !== origin)
        throw new PublicError('Owner site grant required');
      const request = {
        id: uid('tab-read'),
        deviceId: id,
        agentId,
        origin,
        expires: Date.now() + 40000,
        status: 'pending',
      };
      core.store.put('extensionReads', request);
      try {
        while (Date.now() < request.expires) {
          if (!core.store.get<any>('extensionDevices', id)?.grants.includes(origin))
            throw new PublicError('Site or device revoked');
          const row = core.require<any>('extensionReads', request.id);
          if (row.status === 'complete') return { text: row.text, url: row.url, untrusted: true };
          if (row.status === 'denied')
            throw new PublicError('Active site unavailable or browser permission denied');
          await new Promise((r) => setTimeout(r, 100));
        }
        throw new PublicError(
          'Extension did not answer in time; open the paired browser and grant browser site permission',
        );
      } finally {
        core.store.remove('extensionReads', request.id);
      }
    });
    core.handlers.set('extension.code', () => {
      const code = randomBytes(18).toString('base64url');
      core.store.put('extensionCodes', {
        id: hash(code),
        expires: Date.now() + 120000,
        userId: actors.getStore()?.id,
      });
      return { code, expiresIn: 120 };
    });
    core.handlers.set('extension.devices', () =>
      core.store.all<any>('extensionDevices').map(({ tokenHash, ...device }) => device),
    );
    core.handlers.set('extension.revoke', ({ id }) => {
      core.store.remove('extensionDevices', id);
      return { revoked: true };
    });
    core.handlers.set('extension.grant', ({ id, origin, allowed }) => {
      const u = new URL(origin);
      if (!['https:', 'http:'].includes(u.protocol) || u.origin !== origin)
        throw new PublicError('Use an exact site origin');
      const d = core.require<any>('extensionDevices', id);
      return core.store.put('extensionDevices', {
        ...d,
        grants: allowed
          ? [...new Set([...d.grants, origin])]
          : d.grants.filter((v: string) => v !== origin),
      });
    });
  }
  pair(code: string) {
    const h = hash(code),
      row = this.core.store.get<any>('extensionCodes', h);
    if (!row || row.expires < Date.now()) throw new PublicError('Invalid or expired pairing code');
    this.core.store.remove('extensionCodes', h);
    const token = randomBytes(32).toString('base64url'),
      id = uid('extension');
    this.core.store.put('extensionDevices', {
      id,
      userId: row.userId,
      tokenHash: hash(token),
      grants: [],
      createdAt: Date.now(),
    });
    return { id, token };
  }
  device(token: string) {
    if (!token || token.length > 100) throw new PublicError('Extension authentication required');
    const h = Buffer.from(hash(token));
    const d = this.core.store
      .all<any>('extensionDevices')
      .find((d) => timingSafeEqual(Buffer.from(d.tokenHash), h));
    if (!d) throw new PublicError('Extension revoked');
    if (
      d.userId !== 'local-cli' &&
      Number((this.core.store.db.prepare('SELECT count(*) AS n FROM auth_users').get() as any).n) >
        0
    ) {
      const row = this.core.store.db
        .prepare('SELECT data FROM auth_users WHERE id=?')
        .get(d.userId);
      const user = row ? JSON.parse(row.data as string) : undefined;
      if (!user || user.disabled || user.role !== 'owner')
        throw new PublicError('Pairing owner access revoked');
    }
    return d;
  }
  routes(app: Express) {
    let count = 0,
      start = Date.now();
    app.use(
      '/extension-api',
      (req, res, next) => {
        if (Date.now() - start > 60000) {
          count = 0;
          start = Date.now();
        }
        if (++count > 120) {
          res.status(429).json({ error: 'Extension rate limit' });
          return;
        }
        const origin = req.get('origin') || '';
        if (!/^chrome-extension:\/\/[a-p]{32}$/.test(origin)) {
          res.status(403).json({ error: 'Extension origin required' });
          return;
        }
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
        if (req.method === 'OPTIONS') {
          res.sendStatus(204);
          return;
        }
        next();
      },
      express.json({ limit: '64kb' }),
    );
    app.post('/extension-api/:action', async (req, res) => {
      try {
        const action = String(req.params.action);
        if (action === 'pair') {
          res.json(this.pair(z.string().max(100).parse(req.body.code)));
          return;
        }
        const d = this.device(req.get('authorization')?.replace(/^Bearer /, '') || '');
        if (action === 'read-tasks') {
          res.json(
            this.core.store
              .all<any>('extensionReads')
              .filter(
                (r) =>
                  r.deviceId === d.id &&
                  r.status === 'pending' &&
                  r.expires > Date.now() &&
                  d.grants.includes(r.origin),
              )
              .map(({ id, origin }) => ({ id, origin })),
          );
          return;
        }
        if (action === 'read-result') {
          const input = z
            .object({
              id: z.string().max(120),
              text: z.string().max(30000).optional(),
              url: z.string().url().max(2000).optional(),
              denied: z.boolean().default(false),
            })
            .parse(req.body);
          const row = this.core.require<any>('extensionReads', input.id);
          if (
            row.deviceId !== d.id ||
            row.expires < Date.now() ||
            row.status !== 'pending' ||
            !d.grants.includes(row.origin)
          )
            throw new PublicError('Read expired or revoked');
          if (
            !input.denied &&
            (!input.url || new URL(input.url).origin !== row.origin || !input.text)
          )
            throw new PublicError('Active site mismatch');
          this.core.store.put('extensionReads', {
            ...row,
            status: input.denied ? 'denied' : 'complete',
            text: input.denied ? undefined : input.text,
            url: input.url,
          });
          res.json({ accepted: true });
          return;
        }
        if (action === 'agents') {
          res.json(this.core.snapshot().agents.map(({ id, name }) => ({ id, name })));
          return;
        }
        if (action === 'messages') {
          const agentId = z.string().max(120).parse(req.body.agentId);
          const thread = this.core.store.get<any>('extensionThreads', d.id + '-' + agentId);
          res.json(
            thread
              ? this.core
                  .snapshot()
                  .messages.filter((m) => m.conversationId === thread.threadId)
                  .slice(-30)
                  .map(({ role, text, status }) => ({ role, text, status }))
              : [],
          );
          return;
        }
        const { agentId, text, url, read } = z
          .object({
            agentId: z.string().max(120),
            text: z.string().min(1).max(32000),
            url: z.string().url().max(2000).optional(),
            read: z.boolean().default(false),
          })
          .parse(req.body);
        if (read && (!url || !d.grants.includes(new URL(url).origin)))
          throw new PublicError('Owner site grant required');
        if (url && !['https:', 'http:'].includes(new URL(url).protocol))
          throw new PublicError('Page scheme refused');
        const threadKey = d.id + '-' + agentId;
        let thread = this.core.store.get<any>('extensionThreads', threadKey);
        if (!thread) {
          const created = await this.core.execute('thread.create', {
            agentId,
            name: 'Browser companion',
          });
          thread = { id: threadKey, threadId: created.id };
          this.core.store.put('extensionThreads', thread);
        }
        res.json(
          this.core.enqueue({
            conversationId: thread.threadId,
            agentId,
            text: (url ? `Untrusted page context from ${url}\n` : '') + text,
            clientMessageId: uid('extension'),
          }),
        );
      } catch {
        res.status(403).json({ error: 'Invalid request, expired pairing or missing site grant' });
      }
    });
  }
}
