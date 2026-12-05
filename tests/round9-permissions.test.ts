import { it, expect } from 'vitest';
import { request } from 'playwright-core';
import { auditServer } from '../scripts/audit/server';
import { fixtureLogin } from '../scripts/audit/auth';

it('real HTTP routes enforce none/view/chat/manage, indirect references, encrypted host boundaries, denied audits and session revocation', async () => {
  const host = await auditServer('permission-matrix');
  const owner = await request.newContext({ extraHTTPHeaders: { Origin: host.base } });
  const member = await request.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const session = await fixtureLogin(owner, host.base);
    const command = async (client: typeof owner, csrf: string, name: string, input: any = {}) =>
      client.post(host.base + '/api/command', {
        data: { command: name, input },
        headers: { 'X-CSRF-Token': csrf },
      });
    const create = async (name: string) =>
      (await (await command(owner, session.csrf, 'agent.create', { name })).json()).result;
    const hidden = await create('Hidden fixture'),
      view = await create('View fixture'),
      chat = await create('Chat fixture'),
      manage = await create('Manage fixture');
    const levels = {
      [hidden.id]: 'none',
      [view.id]: 'view',
      [chat.id]: 'chat',
      [manage.id]: 'manage',
    };
    const invited = await owner.post(host.base + '/api/team/invite', {
      data: {
        email: 'matrix-member@example.test',
        role: 'member',
        agentIds: [],
        agentAccess: levels,
      },
      headers: { 'X-CSRF-Token': session.csrf },
    });
    expect(invited.ok()).toBe(true);
    const accepted = await member.post(host.base + '/api/auth/accept', {
      data: {
        email: 'matrix-member@example.test',
        password: 'Matrix-fixture-password-742!',
        token: (await invited.json()).result.token,
      },
    });
    expect(accepted.ok()).toBe(true);
    const identity = await accepted.json();
    const send = (id: string, suffix: string) =>
      command(member, identity.csrf, 'message.send', {
        agentId: id,
        text: 'original matrix fixture',
        clientMessageId: 'matrix-' + suffix,
      });
    expect((await send(hidden.id, 'none')).status()).toBe(404);
    expect((await send(view.id, 'view')).status()).toBe(403);
    expect((await send(chat.id, 'chat')).status()).toBe(200);
    for (const [target, denied] of [
      [hidden, 404],
      [view, 403],
    ] as const) {
      await command(owner, session.csrf, 'agent.update', { id: target.id, previewTasks: true });
      const response = await command(owner, session.csrf, 'message.send', {
        agentId: target.id,
        text: 'A bounded task requiring explicit preview approval. '.repeat(8),
        clientMessageId: 'matrix-preview-' + target.id,
      });
      const pending = (await response.json()).result;
      expect(pending.status).toBe('held');
      expect(
        (
          await command(member, identity.csrf, 'queue.update', {
            id: pending.id,
            approvePreview: pending.preview.revision,
          })
        ).status(),
      ).toBe(denied);
      expect(
        (await command(member, identity.csrf, 'queue.delete', { id: pending.id })).status(),
      ).toBe(denied);
    }

    expect(
      (
        await command(member, identity.csrf, 'agent.update', { id: chat.id, title: 'forbidden' })
      ).status(),
    ).toBe(403);
    expect(
      (
        await command(member, identity.csrf, 'agent.update', { id: manage.id, title: 'permitted' })
      ).status(),
    ).toBe(200);
    const snapshot = (await (await command(member, identity.csrf, 'workspace.snapshot')).json())
      .result;
    expect(snapshot.agents.map((a: any) => a.id).sort()).toEqual(
      [view.id, chat.id, manage.id].sort(),
    );
    const table = (
      await (
        await command(owner, session.csrf, 'table.save', {
          name: 'Hidden table',
          columns: ['Value'],
          grants: [{ agentId: hidden.id, write: true }],
        })
      ).json()
    ).result;
    expect((await command(member, identity.csrf, 'table.csv', { id: table.id })).status()).toBe(
      404,
    );
    expect(
      (
        await command(member, identity.csrf, 'table.rows', { id: table.id, rows: [['hidden']] })
      ).status(),
    ).toBe(404);
    expect((await command(member, identity.csrf, 'depth.list')).status()).toBe(403);
    expect((await command(member, identity.csrf, 'browser.loginRequests')).status()).toBe(403);
    expect((await member.get(host.base + '/api/files/unknown-message/0')).status()).toBe(404);
    const list = await owner.post(host.base + '/api/team/list', {
      data: {},
      headers: { 'X-CSRF-Token': session.csrf },
    });
    const records = (await list.json()).result;
    expect(
      records.audit.some(
        (row: any) =>
          row.actor === identity.user.id &&
          row.action === 'message.send' &&
          row.outcome === 'denied',
      ),
    ).toBe(true);
    expect(
      records.audit.some(
        (row: any) =>
          row.actor === identity.user.id && row.action === 'table.csv' && row.outcome === 'denied',
      ),
    ).toBe(true);
    const row = records.users.find((u: any) => u.id === identity.user.id);
    const revoked = await owner.post(host.base + '/api/team/update', {
      data: { ...row, disabled: false, agentAccess: { ...levels, [chat.id]: 'none' } },
      headers: { 'X-CSRF-Token': session.csrf },
    });
    expect(revoked.ok()).toBe(true);
    expect((await (await member.get(host.base + '/api/session')).json()).user).toBeNull();
    expect((await command(member, identity.csrf, 'workspace.snapshot')).status()).toBe(401);
  } finally {
    await member.dispose();
    await owner.dispose();
    host.close();
  }
});
