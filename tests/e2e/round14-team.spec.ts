import { test, expect, type BrowserContext } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { nav } from '../../scripts/audit/catalog';

test('authenticated direct threads isolate three members and enforce read-only access, typing, reads and reload persistence', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const host = await auditServer('round14-team');
  const contexts: BrowserContext[] = [];
  const context = async () => {
    const c = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
    contexts.push(c);
    return c;
  };
  try {
    const owner = await context();
    const ownerSession = await fixtureLogin(owner.request, host.base);
    const command = async (c: BrowserContext, csrf: string, name: string, input: unknown = {}) =>
      c.request.post(host.base + '/api/command', {
        data: { command: name, input, requestId: crypto.randomUUID() },
        headers: { 'X-CSRF-Token': csrf },
      });
    const result = async (c: BrowserContext, csrf: string, name: string, input: unknown = {}) => {
      const response = await command(c, csrf, name, input);
      expect(response.ok(), await response.text()).toBe(true);
      return (await response.json()).result;
    };
    const invite = async (email: string, role: string) => {
      const response = await owner.request.post(host.base + '/api/team/invite', {
        data: { email, role, agentIds: [] },
        headers: { 'X-CSRF-Token': ownerSession.csrf },
      });
      expect(response.ok()).toBe(true);
      const token = (await response.json()).result.token;
      const c = await context();
      const accepted = await c.request.post(host.base + '/api/auth/accept', {
        data: { email, token, password: 'Disposable-member-fixture-password-932!' },
      });
      expect(accepted.ok(), await accepted.text()).toBe(true);
      return { c, session: await accepted.json() };
    };
    const member = await invite('member@example.test', 'member');
    const observer = await invite('observer@example.test', 'read-only');
    const ownerId = ownerSession.user.id,
      memberId = member.session.user.id,
      observerId = observer.session.user.id;
    await result(member.c, member.session.csrf, 'team.heartbeat', { status: 'busy' });
    expect(
      (await result(owner, ownerSession.csrf, 'team.state')).members.find(
        (m: any) => m.id === memberId,
      ).status,
    ).toBe('busy');
    const message = {
      peerId: ownerId,
      text: 'Private local thread fixture',
      clientId: 'direct-fixture',
    };
    await result(member.c, member.session.csrf, 'team.send', message);
    await result(member.c, member.session.csrf, 'team.send', message);
    expect(
      (await result(owner, ownerSession.csrf, 'team.state', { peerId: memberId })).messages,
    ).toHaveLength(1);
    expect(
      (await result(observer.c, observer.session.csrf, 'team.state', { peerId: memberId }))
        .messages,
    ).toEqual([]);
    expect(
      (await result(observer.c, observer.session.csrf, 'team.state', { peerId: ownerId })).messages,
    ).toEqual([]);
    expect(
      (
        await command(observer.c, observer.session.csrf, 'team.send', {
          peerId: ownerId,
          text: 'Forbidden',
          clientId: 'observer-send',
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await command(observer.c, observer.session.csrf, 'team.typing', {
          peerId: ownerId,
          typing: true,
        })
      ).status(),
    ).toBe(403);
    await result(member.c, member.session.csrf, 'team.typing', { peerId: ownerId, typing: true });
    expect(
      (await result(owner, ownerSession.csrf, 'team.state', { peerId: memberId })).typing,
    ).toEqual([memberId]);
    const page = await owner.newPage();
    page.setDefaultTimeout(15000);
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await nav(page, 'Team');
    const panel = page.locator('.team-depth');
    await panel.locator('select').nth(1).selectOption(memberId);
    await expect(panel.locator('.direct-thread')).toContainText(message.text);
    await expect
      .poll(
        async () =>
          (
            await result(member.c, member.session.csrf, 'team.state', { peerId: ownerId })
          ).reads.find((r: any) => r.user === ownerId)?.sequence,
      )
      .toBe(1);
    await panel.locator('textarea').fill('Owner reply sent through the visible UI');
    await panel.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(panel.locator('textarea')).toHaveValue('');
    await expect(panel.locator('.direct-thread')).toContainText(
      'Owner reply sent through the visible UI',
    );
    expect(
      (await result(member.c, member.session.csrf, 'team.state', { peerId: ownerId })).messages,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          text: 'Owner reply sent through the visible UI',
          from: ownerId,
          to: memberId,
        }),
      ]),
    );
    await panel.locator('textarea').fill('Unsent draft');
    await panel.locator('select').nth(1).selectOption(observerId);
    await expect(panel.locator('textarea')).toHaveValue('');
    await expect(panel.locator('.direct-thread')).not.toContainText(message.text);
    await page.reload();
    await page.locator('.page-rail').waitFor();
    await nav(page, 'Team');
    await page.locator('.team-depth').waitFor();
    await panel.locator('select').nth(1).selectOption(memberId);
    await expect(panel.locator('.direct-thread')).toContainText(message.text);
    await expect(panel.locator('.direct-thread')).toContainText('Read');
    await expect(panel.locator('.direct-thread')).toContainText(
      'Owner reply sent through the visible UI',
    );
  } finally {
    await Promise.all(contexts.map((c) => c.close().catch(() => {})));
    host.close();
  }
});
