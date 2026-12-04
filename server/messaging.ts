import WebSocket from 'ws';
import { randomBytes, createHash } from 'node:crypto';
import type { Express } from 'express';
import express from 'express';
import { uid, type Core } from './core';
import type { Secrets } from './secrets';
import { PublicError } from './public-error';
import { assertSpawnAllowed } from './safe-mode';
export type IncomingChat = {
  sender: string;
  thread: string;
  text: string;
  eventId: string;
  attachments?: { name: string; content: string; size: number }[];
};
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export class Messaging {
  timer: ReturnType<typeof setInterval>;
  sockets = new Map<string, WebSocket>();
  busy = new Set<string>();
  rates = new Map<string, { start: number; count: number }>();
  constructor(
    readonly core: Core,
    readonly secrets: Secrets,
    readonly transport: typeof fetch = fetch,
  ) {
    core.handlers.set('messaging.list', () =>
      core.store
        .all<any>('messaging')
        .map(({ hookHash, ...c }) => ({ ...c, realService: 'untested against the real service' })),
    );
    core.handlers.set('messaging.save', ({ token, socketToken, ...input }) => {
      core.require('agents', input.agentId);
      const id = input.id || uid('chat');
      secrets.set('chat-' + id, token);
      if (socketToken) secrets.set('chat-socket-' + id, socketToken);
      core.store.put('messaging', {
        ...input,
        id,
        hookHash: digest(token),
        state: 'configured; not connected',
      });
      return { id };
    });
    core.handlers.set('messaging.delete', ({ id }) => {
      this.sockets.get(id)?.close();
      this.sockets.delete(id);
      core.store.remove('messaging', id);
      secrets.remove('chat-' + id);
      secrets.remove('chat-socket-' + id);
      return { deleted: true };
    });
    core.handlers.set('messaging.poll', ({ id }) => this.poll(id));
    core.handlers.set('messaging.test', async ({ id }) => {
      const c = core.require<any>('messaging', id);
      await this.send(c, 'AgentDesk connection test — no agent prompt.');
      return {
        sent: true,
        realService: 'untested against the real service unless this host uses its actual endpoint',
      };
    });
    this.timer = setInterval(() => {
      for (const c of core.store.all<any>('messaging'))
        if (c.enabled)
          void this.poll(c.id).catch(() =>
            core.store.put('messaging', {
              ...core.require<any>('messaging', c.id),
              state: 'connection error; inspect host configuration',
            }),
          );
    }, 10000);
    this.timer.unref();
  }
  base(kind: string) {
    const fixture = process.env.AGENTDESK_MESSAGING_FIXTURE;
    if (fixture) {
      const u = new URL(fixture);
      if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1')
        throw new PublicError('Fixture requires loopback');
      return fixture;
    }
    return {
      telegram: 'https://api.telegram.org',
      slack: 'https://slack.com/api',
      discord: 'https://discord.com/api/v10',
      webhook: '',
    }[kind as 'telegram'];
  }
  async call(c: any, path: string, body: any, method = 'POST') {
    assertSpawnAllowed();
    const base = this.base(c.kind);
    if (!base)
      throw new PublicError(
        'Outbound webhook requires an explicit host AGENTDESK_MESSAGING_WEBHOOK_HTTPS endpoint',
      );
    const r = await this.transport(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization:
          (c.kind === 'discord' ? 'Bot ' : 'Bearer ') +
          (path === '/apps.connections.open'
            ? this.secrets.get('chat-socket-' + c.id) || this.secrets.get('chat-' + c.id)
            : this.secrets.get('chat-' + c.id)),
      },
      body: method === 'GET' ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new PublicError('Messaging request failed');
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of r.body as any) {
      size += chunk.length;
      if (size > 256000) {
        await r.body?.cancel().catch(() => {});
        throw new PublicError('Messaging response limit');
      }
      chunks.push(Buffer.from(chunk));
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data.ok === false) throw new PublicError('Messaging service refused request');
    return data;
  }
  async send(c: any, text: string, thread = c.destination) {
    const content = text.slice(0, 3500),
      token = this.secrets.get('chat-' + c.id);
    if (c.kind === 'telegram')
      return this.call(c, `/bot${token}/sendMessage`, {
        chat_id: thread.split(':')[0],
        text: content,
        ...(thread.includes(':') ? { message_thread_id: thread.split(':')[1] } : {}),
      });
    if (c.kind === 'slack') {
      const [channel, ts] = thread.split(':');
      return this.call(c, '/chat.postMessage', {
        channel,
        text: content,
        ...(ts ? { thread_ts: ts } : {}),
      });
    }
    if (c.kind === 'discord')
      return this.call(c, `/channels/${encodeURIComponent(thread)}/messages`, {
        content,
        allowed_mentions: { parse: [] },
      });
    const endpoint = process.env.AGENTDESK_MESSAGING_WEBHOOK_HTTPS;
    if (!endpoint || new URL(endpoint).protocol !== 'https:')
      throw new PublicError('Host outbound webhook requires HTTPS');
    const { publicFetch } = await import('./network-policy');
    const r = await publicFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ thread, text: content }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new PublicError('Webhook rejected message');
    return { sent: true };
  }
  async incoming(id: string, event: IncomingChat) {
    const c = this.core.require<any>('messaging', id);
    if (!c.enabled || !c.allowed.includes(event.sender))
      throw new PublicError('Sender not allowed or connector disabled');
    if (event.text.length > 16000 || event.thread.length > 200 || event.eventId.length > 200)
      throw new PublicError('Message size limit');
    const key = id + ':' + event.sender,
      now = Date.now();
    let rate = this.rates.get(key);
    if (!rate || now - rate.start > 60000) {
      rate = { start: now, count: 0 };
      this.rates.set(key, rate);
    }
    if (++rate.count > 20) throw new PublicError('Sender rate limit');
    const seen = digest(id + ':' + event.eventId);
    if (this.core.store.get('chatReceipts', seen)) return { duplicate: true };
    const mapId = digest(id + ':' + event.thread);
    let map = this.core.store.get<any>('chatThreads', mapId);
    if (!map) {
      const t = await this.core.execute('thread.create', {
        agentId: c.agentId,
        name: 'External chat',
      });
      map = { id: mapId, connectorId: id, external: event.thread, conversationId: t.id };
      this.core.store.put('chatThreads', map);
    }
    if (event.text.trim().toLowerCase() === 'stop') {
      await this.core.execute('agent.interrupt', { id: c.agentId });
      this.core.store.put('chatReceipts', { id: seen });
      return { stopped: true };
    }
    const attachments = event.attachments || [];
    if (
      attachments.length > 3 ||
      attachments.some(
        (a) =>
          a.size > 256000 ||
          !/^data:text\/plain;base64,[a-zA-Z0-9+/=]+$/.test(a.content) ||
          Buffer.from(a.content.split(',')[1], 'base64').length !== a.size,
      )
    )
      throw new PublicError('Only bounded plain text attachments supported');
    if (c.kind === 'telegram')
      await this.call(c, `/bot${this.secrets.get('chat-' + c.id)}/sendChatAction`, {
        chat_id: event.thread.split(':')[0],
        action: 'typing',
      }).catch(() => {});
    if (c.kind === 'discord')
      await this.call(c, `/channels/${encodeURIComponent(event.thread)}/typing`, {}).catch(
        () => {},
      );
    const delivery = this.core.enqueue({
      agentId: c.agentId,
      conversationId: map.conversationId,
      text: event.text,
      attachments,
      clientMessageId: 'chat-' + seen.slice(0, 48),
      lane: 'messaging',
    });
    this.core.store.put('chatReceipts', {
      id: seen,
      deliveryId: delivery.id,
      connectorId: id,
      thread: event.thread,
    });
    this.core.store.put('chatAudit', {
      id: uid('chat-audit'),
      connectorId: id,
      action: 'received',
      at: now,
    });
    return delivery;
  }
  async complete(d: any, text: string) {
    const receipt = this.core.store.all<any>('chatReceipts').find((r) => r.deliveryId === d.id);
    if (!receipt) return;
    const c = this.core.store.get<any>('messaging', receipt.connectorId);
    if (!c?.enabled) return;
    try {
      await this.send(
        c,
        d.status === 'complete' ? text : 'Agent response stopped or failed.',
        receipt.thread,
      );
      this.core.store.put('chatAudit', {
        id: uid('chat-audit'),
        connectorId: c.id,
        action: 'replied',
        at: Date.now(),
      });
    } catch {
      this.core.store.put('messaging', {
        ...c,
        state: 'reply failed; not retried to avoid duplicates',
      });
    }
  }
  async poll(id: string) {
    assertSpawnAllowed();
    const c = this.core.require<any>('messaging', id);
    if (!c.enabled) throw new PublicError('Enable connector first');
    if (this.busy.has(id)) return { busy: true };
    this.busy.add(id);
    try {
      if (c.kind === 'telegram') {
        const data = await this.call(c, `/bot${this.secrets.get('chat-' + id)}/getUpdates`, {
          offset: c.offset || 0,
          timeout: 0,
          allowed_updates: ['message'],
        });
        for (const u of (data.result || []).slice(0, 100)) {
          const m = u.message;
          if (m?.text && !m.from?.is_bot)
            await this.incoming(id, {
              sender: String(m.from.id),
              thread: String(m.chat.id) + (m.message_thread_id ? ':' + m.message_thread_id : ''),
              text: m.text,
              eventId: String(u.update_id),
            }).catch(() => {});
          c.offset = u.update_id + 1;
        }
        this.core.store.put('messaging', { ...c, state: 'poll succeeded; real service untested' });
      } else if (['slack', 'discord'].includes(c.kind)) {
        if (!this.sockets.has(id)) await this.socket(c);
      }
      return { connected: this.sockets.has(id) || c.kind === 'telegram' };
    } finally {
      this.busy.delete(id);
    }
  }
  async socket(c: any) {
    let url: string;
    if (c.kind === 'slack') {
      const r = await this.call(c, '/apps.connections.open', {});
      url = r.url;
    } else {
      const r = await this.call(c, '/gateway/bot', {}, 'GET');
      url = r.url + '?v=10&encoding=json';
    }
    const u = new URL(url);
    const fixture = process.env.AGENTDESK_MESSAGING_FIXTURE;
    if (
      !(fixture && u.hostname === '127.0.0.1') &&
      (u.protocol !== 'wss:' ||
        !(u.hostname.endsWith('.slack.com') || u.hostname === 'gateway.discord.gg'))
    )
      throw new PublicError('Untrusted gateway');
    const ws = new WebSocket(url, { maxPayload: 256000 });
    this.sockets.set(c.id, ws);
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    ws.on('message', async (b) => {
      try {
        const e = JSON.parse(b.toString());
        if (c.kind === 'slack') {
          if (e.envelope_id) ws.send(JSON.stringify({ envelope_id: e.envelope_id }));
          const m = e.payload?.event;
          if (m?.type === 'message' && !m.bot_id && m.text)
            await this.incoming(c.id, {
              sender: m.user,
              thread: m.channel + ':' + (m.thread_ts || m.ts),
              text: m.text,
              eventId: e.envelope_id,
            });
        } else {
          if (e.op === 10) {
            ws.send(
              JSON.stringify({
                op: 2,
                d: {
                  token: this.secrets.get('chat-' + c.id),
                  intents: 33281,
                  properties: { os: process.platform, browser: 'AgentDesk', device: 'AgentDesk' },
                },
              }),
            );
            heartbeat = setInterval(
              () => {
                if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ op: 1, d: null }));
              },
              Math.max(1000, e.d.heartbeat_interval),
            );
          }
          if (e.t === 'MESSAGE_CREATE' && !e.d.author.bot)
            await this.incoming(c.id, {
              sender: e.d.author.id,
              thread: e.d.channel_id,
              text: e.d.content,
              eventId: e.d.id,
            });
        }
      } catch {
        /* denied/malformed external events never become commands */
      }
    });
    const end = () => {
      if (heartbeat) clearInterval(heartbeat);
      this.sockets.delete(c.id);
    };
    ws.on('close', end);
    ws.on('error', () => {
      ws.close();
      end();
    });
  }
  routes(app: Express) {
    app.post('/messaging-hooks/:id', express.json({ limit: '1mb' }), async (req, res) => {
      try {
        const c = this.core.require<any>('messaging', String(req.params.id));
        if (c.kind !== 'webhook' || digest(req.get('x-connector-token') || '') !== c.hookHash)
          throw Error();
        const e = req.body;
        if (
          typeof e.sender !== 'string' ||
          typeof e.thread !== 'string' ||
          typeof e.eventId !== 'string' ||
          typeof e.text !== 'string'
        )
          throw Error();
        res.json(await this.incoming(c.id, e));
      } catch {
        res.status(403).json({ error: 'Connector refused request' });
      }
    });
  }
  close() {
    clearInterval(this.timer);
    for (const ws of this.sockets.values()) ws.close();
  }
}
