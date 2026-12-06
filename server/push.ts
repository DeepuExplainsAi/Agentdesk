import * as webpush from 'web-push';
import { uid, type Core } from './core';
import type { Secrets } from './secrets';
import { actors } from './request-context';
import { notificationAllowed } from '../shared/user-behavior';
import { PublicError } from './public-error';
export class PushService {
  constructor(
    readonly core: Core,
    readonly secrets: Secrets,
    readonly send: typeof webpush.sendNotification = webpush.sendNotification,
  ) {
    let keys = secrets.get('webpush-vapid');
    if (!keys) {
      keys = JSON.stringify(webpush.generateVAPIDKeys());
      secrets.set('webpush-vapid', keys);
    }
    const vapid = JSON.parse(keys);
    core.handlers.set('push.key', () => ({ publicKey: vapid.publicKey }));
    core.handlers.set('push.devices', () =>
      core.store
        .all<any>('pushDevices')
        .filter((d) => d.userId === actors.getStore()?.id)
        .map(({ subscription, ...d }) => d),
    );
    core.handlers.set('push.subscribe', ({ name, ...subscription }) => {
      const u = new URL(subscription.endpoint);
      if (
        u.protocol !== 'https:' ||
        !['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(
          u.hostname,
        ) ||
        u.username ||
        u.password
      )
        throw new PublicError('Unsupported push service endpoint');
      const userId = actors.getStore()?.id;
      if (!userId) throw new PublicError('User required');
      if (core.store.all<any>('pushDevices').filter((d) => d.userId === userId).length >= 20)
        throw new PublicError('Device subscription limit');
      const id = uid('push');
      secrets.set(id, JSON.stringify(subscription));
      return core.store.put('pushDevices', { id, userId, name, createdAt: Date.now() });
    });
    core.handlers.set('push.revoke', ({ id }) => {
      this.owned(id);
      core.store.remove('pushDevices', id);
      secrets.remove(id);
      return { revoked: true };
    });
    core.handlers.set('push.test', ({ id }) => {
      const d = this.owned(id);
      return this.notify(d, { agentId: '', conversationId: '', status: 'complete' }, vapid);
    });
  }
  owned(id: string) {
    const d = this.core.require<any>('pushDevices', id);
    if (d.userId !== actors.getStore()?.id) throw new PublicError('Device access denied');
    return d;
  }
  async notify(device: any, event: any, vapid = JSON.parse(this.secrets.get('webpush-vapid')!)) {
    const preferences = this.core.store.get<any>('userPreferences', device.userId);
    if (!notificationAllowed(preferences?.notifications, event))
      return { sent: false, reason: 'Quiet hours or rule' };
    try {
      await this.send(
        JSON.parse(this.secrets.get(device.id)!),
        JSON.stringify({ title: 'AgentDesk', body: 'Workspace activity is ready.', url: '/' }),
        {
          TTL: 60,
          vapidDetails: {
            subject: process.env.AGENTDESK_PUSH_SUBJECT || 'mailto:owner@localhost',
            ...vapid,
          },
        },
      );
      return { sent: true };
    } catch (e: any) {
      if ([404, 410].includes(e.statusCode)) {
        this.core.store.remove('pushDevices', device.id);
        this.secrets.remove(device.id);
      }
      throw new PublicError('Push delivery failed');
    }
  }
  async completed(event: any) {
    if (event.suppressNotification || event.quietPending || event.quiet) return;
    for (const d of this.core.store.all<any>('pushDevices'))
      await this.notify(d, event).catch(() => {});
  }
}
