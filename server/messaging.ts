import WebSocket from 'ws';
import { randomBytes, createHash } from 'node:crypto';
import type { Express } from 'express';
import express from 'express';
import { uid, type Core } from './core';
import type { Secrets } from './secrets';
import { PublicError } from './public-error';
import { GATEWAY_WATCHDOG, wireSilenceDisconnect } from './gateway-watchdog';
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
  /** Spec file 00, row 253: called once for each accepted incoming message (not for duplicates or refusals). */
  onMessage?: (message: { id: string; channel: string; user: string }) => void;
  timer: ReturnType<typeof setInterval>;
  sockets = new Map<string, WebSocket>();
  busy = new Set<string>();
  sending = new Set<string>();
  receiving = new Set<string>();
  outboxTimer: ReturnType<typeof setInterval>;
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
    core.handlers.set('messaging.file', ({ id, name, content }) =>
      this.sendFile(core.require<any>('messaging', id), {
        name,
        content,
        size: Buffer.from(content.split(',')[1] || '', 'base64').length,
      }),
    );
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
    this.outboxTimer = setInterval(() => void this.flushOutbox(), 1000);
    this.outboxTimer.unref();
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
        ...(c.idempotencyKey ? { 'Idempotency-Key': c.idempotencyKey } : {}),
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
        ...(c.idempotencyKey ? { client_msg_id: c.idempotencyKey } : {}),
        text: content,
        ...(ts ? { thread_ts: ts } : {}),
      });
    }
    if (c.kind === 'discord')
      return this.call(c, `/channels/${encodeURIComponent(thread)}/messages`, {
        content,
        ...(c.idempotencyKey
          ? { nonce: digest(c.idempotencyKey).slice(0, 24), enforce_nonce: true }
          : {}),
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
    const key = digest(id + ':' + event.eventId);
    if (this.receiving.has(key)) return { duplicate: true };
    this.receiving.add(key);
    try {
      const delivery = await this.receive(id, event);
      if (!(delivery as { duplicate?: boolean }).duplicate)
        this.onMessage?.({ id: `${id}:${event.eventId}`, channel: event.thread, user: event.sender });
      return delivery;
    } finally {
      this.receiving.delete(key);
    }
  }
  private async receive(id: string, event: IncomingChat) {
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
          a.size > 1000000 ||
          !/^data:(?:text\/plain|image\/(?:png|jpeg|gif|webp));base64,[a-zA-Z0-9+/=]+$/.test(
            a.content,
          ) ||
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
    if (!receipt || this.core.store.get('chatOutbox', d.id)) return;
    const c = this.core.store.get<any>('messaging', receipt.connectorId);
    if (!c?.enabled) return;
    this.secrets.set(
      'chat-outbox-' + d.id,
      JSON.stringify({
        text: d.status === 'complete' ? text : 'Agent response stopped or failed.',
        thread: receipt.thread,
      }),
    );
    this.core.store.put('chatOutbox', {
      id: d.id,
      connectorId: c.id,
      status: 'pending',
      attempts: 0,
      nextAt: Date.now(),
    });
    await this.flushOutbox();
  }
  async flushOutbox(now = Date.now()) {
    for (const row of this.core.store
      .all<any>('chatOutbox')
      .filter((r) => r.status === 'pending' && r.nextAt <= now)
      .slice(0, 20)) {
      if (this.sending.has(row.id)) continue;
      const c = this.core.store.get<any>('messaging', row.connectorId);
      if (!c?.enabled) continue;
      this.sending.add(row.id);
      try {
        const payload = JSON.parse(this.secrets.get('chat-outbox-' + row.id) || '{}');
        if (typeof payload.text !== 'string') throw new PublicError('Outbox payload unavailable');
        await this.send({ ...c, idempotencyKey: row.id }, payload.text, payload.thread);
        this.core.store.put('chatOutbox', {
          ...row,
          attempts: row.attempts + 1,
          status: 'delivered',
        });
        this.secrets.remove('chat-outbox-' + row.id);
        this.core.store.put('chatAudit', {
          id: uid('chat-audit'),
          connectorId: c.id,
          action: 'replied',
          at: now,
        });
      } catch {
        const attempts = row.attempts + 1;
        this.core.store.put('chatOutbox', {
          ...row,
          attempts,
          nextAt: now + Math.min(60000, 1000 * 2 ** attempts),
          status: attempts >= 5 ? 'failed' : 'pending',
        });
        this.core.store.put('messaging', {
          ...c,
          state:
            attempts >= 5
              ? 'outbox failed after five attempts; review destination before manual retry'
              : 'reply pending retry; at-least-once delivery',
        });
      } finally {
        this.sending.delete(row.id);
      }
    }
  }
  async media(c: any, url: string, name: string, mime: string) {
    const u = new URL(url),
      fixture = process.env.AGENTDESK_MESSAGING_FIXTURE;
    const fixtureOrigin = fixture ? new URL(fixture).origin : undefined;
    const allowed =
      (u.protocol === 'https:' &&
        !u.username &&
        !u.password &&
        ((c.kind === 'telegram' && u.hostname === 'api.telegram.org') ||
          (c.kind === 'slack' && u.hostname === 'files.slack.com') ||
          (c.kind === 'discord' &&
            ['cdn.discordapp.com', 'media.discordapp.net'].includes(u.hostname)))) ||
      (fixtureOrigin && u.origin === fixtureOrigin);
    if (!allowed) throw new PublicError('Untrusted media host');
    const type = mime.split(';')[0];
    if (!['text/plain', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(type))
      throw new PublicError('Unsupported media type');
    const response = await this.transport(url, {
      headers:
        c.kind === 'slack' ? { Authorization: 'Bearer ' + this.secrets.get('chat-' + c.id) } : {},
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new PublicError('Media download refused');
    const parts: Buffer[] = [];
    let size = 0;
    for await (const chunk of response.body as any) {
      size += chunk.length;
      if (size > 1000000) throw new PublicError('Media exceeds 1 MB');
      parts.push(Buffer.from(chunk));
    }
    return {
      name: name.slice(0, 120),
      size,
      content: `data:${type};base64,` + Buffer.concat(parts).toString('base64'),
    };
  }
  async sendFile(c: any, file: { name: string; content: string; size: number }) {
    const parsed =
      /^data:(text\/plain|image\/(?:png|jpeg|gif|webp));base64,([a-zA-Z0-9+/=]+)$/.exec(
        file.content,
      );
    if (!parsed || file.size > 1000000 || Buffer.from(parsed[2], 'base64').length !== file.size)
      throw new PublicError('Bounded text/image attachment required');
    const bytes = Buffer.from(parsed[2], 'base64'),
      token = this.secrets.get('chat-' + c.id);
    if (c.kind === 'slack') {
      const upload = await this.call(c, '/files.getUploadURLExternal', {
        filename: file.name,
        length: bytes.length,
      });
      const target = new URL(upload.upload_url),
        fixture = process.env.AGENTDESK_MESSAGING_FIXTURE;
      if (
        !(target.protocol === 'https:' && target.hostname === 'files.slack.com') &&
        !(fixture && target.origin === new URL(fixture).origin)
      )
        throw new PublicError('Untrusted upload host');
      const sent = await this.transport(target.href, {
        method: 'POST',
        body: bytes,
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (!sent.ok) throw new PublicError('Upload failed');
      const [channel_id, thread_ts] = c.destination.split(':');
      return this.call(c, '/files.completeUploadExternal', {
        files: [{ id: upload.file_id, title: file.name }],
        channel_id,
        ...(thread_ts ? { thread_ts } : {}),
      });
    }
    if (!['telegram', 'discord'].includes(c.kind))
      throw new PublicError('File upload requires a configured messaging media API');
    const form = new FormData();
    form.set(
      c.kind === 'telegram' ? 'document' : 'files[0]',
      new Blob([bytes], { type: parsed[1] }),
      file.name,
    );
    if (c.kind === 'telegram') form.set('chat_id', c.destination.split(':')[0]);
    else form.set('payload_json', JSON.stringify({ allowed_mentions: { parse: [] } }));
    const path =
      c.kind === 'telegram'
        ? `/bot${token}/sendDocument`
        : `/channels/${encodeURIComponent(c.destination)}/messages`;
    const response = await this.transport(this.base(c.kind) + path, {
      method: 'POST',
      headers: c.kind === 'discord' ? { Authorization: 'Bot ' + token } : {},
      body: form,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new PublicError('Media upload refused');
    return { sent: true };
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
          timeout: 8,
          allowed_updates: ['message'],
        });
        for (const u of (data.result || []).slice(0, 100)) {
          const m = u.message;
          const files = [];
          if (m?.document && m.document.file_size <= 1000000) {
            const metadata = await this.call(c, `/bot${this.secrets.get('chat-' + id)}/getFile`, {
              file_id: m.document.file_id,
            });
            if (
              !/^[a-zA-Z0-9_./-]+$/.test(metadata.result.file_path) ||
              metadata.result.file_path.includes('..')
            )
              throw new PublicError('Media path refused');
            files.push(
              await this.media(
                c,
                this.base(c.kind) +
                  `/file/bot${this.secrets.get('chat-' + id)}/` +
                  metadata.result.file_path,
                m.document.file_name || 'attachment.txt',
                m.document.mime_type || 'text/plain',
              ),
            );
          }
          if ((m?.text || files.length) && !m.from?.is_bot)
            await this.incoming(id, {
              sender: String(m.from.id),
              thread: String(m.chat.id) + (m.message_thread_id ? ':' + m.message_thread_id : ''),
              text: m.text || m.caption || 'Attachment',
              attachments: files,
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
    let heartbeat: ReturnType<typeof setInterval> | undefined,
      acknowledged = true,
      lastWireAt = Date.now();
    // AUD-04-077-B: 90 s of complete wire silence starts disconnect recovery; checked on the 15 s health-poll cadence.
    const silence = setInterval(() => {
      if (wireSilenceDisconnect({ lastWireAt, now: Date.now() })) ws.close();
    }, GATEWAY_WATCHDOG.healthPollMs);
    let gateway: any;
    try {
      gateway = JSON.parse(this.secrets.get('chat-gateway-' + c.id) || '{}');
    } catch {
      gateway = {};
    }
    ws.on('message', async (b) => {
      lastWireAt = Date.now();
      try {
        const e = JSON.parse(b.toString());
        if (c.kind === 'slack') {
          if (e.envelope_id) ws.send(JSON.stringify({ envelope_id: e.envelope_id }));
          const m = e.payload?.event;
          const files = [];
          for (const file of (m?.files || []).slice(0, 3))
            if (file.size <= 1000000)
              files.push(
                await this.media(
                  c,
                  file.url_private_download || file.url_private,
                  file.name,
                  file.mimetype,
                ),
              );
          if (m?.type === 'message' && !m.bot_id && (m.text || files.length))
            await this.incoming(c.id, {
              sender: m.user,
              thread: m.channel + ':' + (m.thread_ts || m.ts),
              text: m.text || 'Attachment',
              attachments: files,
              eventId: e.envelope_id,
            });
        } else {
          if (e.s !== undefined) gateway.seq = e.s;
          if (e.t === 'READY') gateway.session = e.d.session_id;
          if (e.op === 11) acknowledged = true;
          if (e.op === 9) gateway = {};
          if (e.op === 7 || e.op === 9) {
            ws.close();
            return;
          }
          this.secrets.set('chat-gateway-' + c.id, JSON.stringify(gateway));
          if (e.op === 10) {
            ws.send(
              JSON.stringify({
                op: gateway.session ? 6 : 2,
                d: gateway.session
                  ? {
                      token: this.secrets.get('chat-' + c.id),
                      session_id: gateway.session,
                      seq: gateway.seq,
                    }
                  : {
                      token: this.secrets.get('chat-' + c.id),
                      intents: 33281,
                      properties: {
                        os: process.platform,
                        browser: 'AgentDesk',
                        device: 'AgentDesk',
                      },
                    },
              }),
            );
            heartbeat = setInterval(
              () => {
                if (!acknowledged) {
                  ws.close();
                  return;
                }
                acknowledged = false;
                if (ws.readyState === WebSocket.OPEN)
                  ws.send(JSON.stringify({ op: 1, d: gateway.seq ?? null }));
              },
              Math.max(1000, e.d.heartbeat_interval),
            );
          }
          if (e.t === 'MESSAGE_CREATE' && !e.d.author.bot) {
            const files = [];
            for (const file of (e.d.attachments || []).slice(0, 3))
              if (file.size <= 1000000)
                files.push(
                  await this.media(c, file.url, file.filename, file.content_type || 'text/plain'),
                );
            await this.incoming(c.id, {
              sender: e.d.author.id,
              thread: e.d.channel_id,
              text: e.d.content || 'Attachment',
              attachments: files,
              eventId: e.d.id,
            });
          }
        }
      } catch {
        /* denied/malformed external events never become commands */
      }
    });
    const end = () => {
      if (heartbeat) clearInterval(heartbeat);
      if (silence) clearInterval(silence);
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
    clearInterval(this.outboxTimer);
    for (const ws of this.sockets.values()) ws.close();
  }
}
