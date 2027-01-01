import { createHash } from 'node:crypto';
import type { Core } from './core';
import { DM_TEXT_CHARS } from './prompt-limits';

type Data = {
  get<T = any>(collection: string, id: string): T | undefined;
  all<T = any>(collection: string): T[];
  put<T extends { id: string }>(collection: string, value: T): T;
};
export class TeamLedger {
  constructor(
    readonly store: Data,
    readonly members: () => { id: string; name: string }[],
    readonly now = Date.now,
  ) {}
  member(id: string) {
    if (!this.members().some((m) => m.id === id)) throw new Error('Member unavailable');
  }
  thread(a: string, b: string) {
    this.member(a);
    this.member(b);
    if (a === b) throw new Error('Choose another member');
    return (
      'direct-' +
      createHash('sha256')
        .update(JSON.stringify([a, b].sort()))
        .digest('hex')
    );
  }
  heartbeat(userId: string, sessionId: string, status: 'online' | 'busy' | 'offline') {
    this.member(userId);
    return this.store.put('teamPresence', {
      id: userId + '-' + sessionId,
      userId,
      status,
      at: this.now(),
    });
  }
  send(from: string, to: string, text: string, clientId: string) {
    const threadId = this.thread(from, to),
      id =
        'direct-message-' +
        createHash('sha256')
          .update(from + ':' + clientId)
          .digest('hex');
    const previous = this.store.get<any>('directMessages', id);
    if (previous) {
      if (previous.threadId !== threadId || previous.text !== text)
        throw new Error('Message id already used');
      return previous;
    }
    // AUD-04-004-C: the spec's direct-message limit (DM_TEXT_CHARS, 20,000 characters).
    if (!text.trim() || text.length > DM_TEXT_CHARS) throw new Error('Bounded message required');
    const rows = this.store.all<any>('directMessages').filter((m) => m.threadId === threadId);
    if (rows.length >= 10000) throw new Error('Direct thread limit reached');
    const row = this.store.put('directMessages', {
      id,
      threadId,
      from,
      to,
      text,
      sequence: rows.length + 1,
      createdAt: this.now(),
    });
    this.typing(from, to, false);
    return row;
  }
  typing(from: string, to: string, typing: boolean) {
    const threadId = this.thread(from, to);
    return this.store.put('directTyping', {
      id: threadId + '-' + from,
      threadId,
      from,
      until: typing ? this.now() + 5000 : 0,
    });
  }
  read(user: string, peer: string, sequence: number) {
    const threadId = this.thread(user, peer),
      id = threadId + '-' + user;
    const maximum = this.store
      .all<any>('directMessages')
      .filter((m) => m.threadId === threadId).length;
    const cursor = Math.max(
      this.store.get<any>('directReads', id)?.sequence || 0,
      Math.min(maximum, Math.max(0, sequence)),
    );
    return this.store.put('directReads', { id, threadId, user, sequence: cursor });
  }
  state(user: string, peer?: string) {
    this.member(user);
    const threadId = peer ? this.thread(user, peer) : undefined;
    const presence = this.store.all<any>('teamPresence');
    return {
      members: this.members().map((m) => {
        const live = presence.filter(
          (p) => p.userId === m.id && this.now() - p.at < 45000 && p.status !== 'offline',
        );
        return {
          ...m,
          status: live.some((p) => p.status === 'busy')
            ? 'busy'
            : live.length
              ? 'online'
              : 'offline',
        };
      }),
      messages: threadId
        ? this.store
            .all<any>('directMessages')
            .filter((m) => m.threadId === threadId)
            .sort((a, b) => a.sequence - b.sequence)
        : [],
      reads: threadId
        ? this.store.all<any>('directReads').filter((r) => r.threadId === threadId)
        : [],
      typing: threadId
        ? this.store
            .all<any>('directTyping')
            .filter((t) => t.threadId === threadId && t.from !== user && t.until > this.now())
            .map((t) => t.from)
        : [],
    };
  }
}
export function registerTeamDepth(
  core: Core,
  currentActor: () => { id: string; sessionId?: string; role: string } | undefined,
) {
  const ledger = new TeamLedger(core.store, () =>
    core.store.db
      .prepare('SELECT data FROM auth_users')
      .all()
      .map((r) => JSON.parse(r.data as string))
      .filter((u) => !u.disabled)
      .map((u) => ({ id: u.id, name: u.email })),
  );
  const actor = () => {
    const identity = currentActor();
    if (!identity) throw new Error('Sign in required');
    return identity;
  };
  core.handlers.set('team.state', ({ peerId }) => ledger.state(actor().id, peerId));
  core.handlers.set('team.heartbeat', ({ status }) =>
    ledger.heartbeat(actor().id, actor().sessionId || 'local', status),
  );
  core.handlers.set('team.send', ({ peerId, text, clientId }) => {
    if (actor().role === 'read-only') throw new Error('Read-only account');
    return ledger.send(actor().id, peerId, text, clientId);
  });
  core.handlers.set('team.typing', ({ peerId, typing }) =>
    ledger.typing(actor().id, peerId, typing),
  );
  core.handlers.set('team.read', ({ peerId, sequence }) =>
    ledger.read(actor().id, peerId, sequence),
  );
}
