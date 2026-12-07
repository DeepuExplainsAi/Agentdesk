import { mkdirSync } from 'node:fs';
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
    for (const [name, input] of [
      ['team.heartbeat', { status: 'online' }],
      ['team.read', { peerId: ownerId, sequence: 1 }],
    ] as const)
      expect((await command(observer.c, observer.session.csrf, name, input)).status()).toBe(403);
    const page = await owner.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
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
    // Hold a committed response while another member's new draft is typed.
    let releaseSend!: () => void;
    const sendGate = new Promise<void>((resolve) => {
      releaseSend = resolve;
    });
    let holdSend = true;
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON()?.command !== 'team.send' || !holdSend)
        return route.continue();
      holdSend = false;
      const response = await route.fetch();
      await sendGate;
      await route.fulfill({ response });
    });
    await panel.locator('textarea').fill('Delayed response fixture');
    await panel.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(panel.getByRole('button', { name: 'Send', exact: true })).toBeDisabled();
    await panel.locator('select').nth(1).selectOption(observerId);
    await expect(panel.locator('textarea')).toBeVisible();
    await panel.locator('textarea').fill('New peer draft must survive');
    releaseSend();
    await expect(panel.getByRole('button', { name: 'Send', exact: true })).toBeEnabled();
    await expect(panel.locator('textarea')).toHaveValue('New peer draft must survive');
    await page.unroute('**/api/command');
    await panel.locator('select').nth(1).selectOption(memberId);
    await expect(panel.locator('.direct-thread')).toContainText('Delayed response fixture');
    // Simulate a lost response after commit. The UI retry must reuse clientId.
    let loseResponse = true;
    const clientIds: string[] = [];
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.command !== 'team.send') return route.continue();
      clientIds.push(body.input.clientId);
      if (!loseResponse) return route.continue();
      loseResponse = false;
      await route.fetch();
      await route.abort('failed');
    });
    await panel.locator('textarea').fill('Idempotent retry fixture');
    await panel.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(panel.getByRole('alert')).toContainText('Message could not be sent');
    await expect(panel.locator('textarea')).toHaveValue('Idempotent retry fixture');
    await panel.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(panel.locator('textarea')).toHaveValue('');
    expect(clientIds).toHaveLength(2);
    expect(clientIds[0]).toBe(clientIds[1]);
    const retries = (
      await result(member.c, member.session.csrf, 'team.state', { peerId: ownerId })
    ).messages.filter((m: any) => m.text === 'Idempotent retry fixture');
    expect(retries).toHaveLength(1);
    await page.unroute('**/api/command');
    // Transient poll failures preserve selection and draft, then clear only the refresh error on recovery.
    await panel.locator('textarea').fill('Draft survives failed refresh');
    let failPoll = true;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body?.command !== 'team.state' || !body.input.peerId || !failPoll)
        return route.continue();
      failPoll = false;
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Fixture unavailable' }),
      });
    });
    await expect(panel.getByRole('alert')).toContainText('Thread could not be refreshed', {
      timeout: 10000,
    });
    await expect(panel.locator('select').nth(1)).toHaveValue(memberId);
    await expect(panel.locator('textarea')).toHaveValue('Draft survives failed refresh');
    await expect(panel.getByRole('alert')).toHaveCount(0);
    await expect(panel.locator('textarea')).toHaveValue('Draft survives failed refresh');
    await expect(panel.locator('.direct-thread')).toContainText('Idempotent retry fixture');
    await expect(panel.locator('select').nth(1)).toHaveValue(memberId);
    await page.unroute('**/api/command');
    mkdirSync('artifacts/review-hardening/screenshots', { recursive: true });
    await page.screenshot({
      path: 'artifacts/review-hardening/screenshots/team-retry-recovery.png',
      fullPage: true,
    });
    let heartbeatFails = true;
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON()?.command !== 'team.heartbeat' || !heartbeatFails)
        return route.continue();
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Presence fixture unavailable' }),
      });
    });
    await panel.locator('select').first().selectOption('busy');
    await expect(panel.getByRole('alert')).toContainText('Thread could not be refreshed');
    await expect(panel.locator('select').first()).toHaveValue('online');
    expect(await page.evaluate(() => localStorage.getItem('agentdesk:presence'))).not.toBe('busy');
    heartbeatFails = false;
    await panel.locator('select').first().selectOption('busy');
    await expect(panel.getByRole('alert')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('agentdesk:presence'))).toBe('busy');
    await page.unroute('**/api/command');
    const observerPage = await observer.c.newPage();
    await observerPage.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await observerPage.goto(host.base);
    await observerPage.locator('.page-rail').waitFor();
    await nav(observerPage, 'Team');
    await expect(observerPage.locator('.team-depth select').first()).toBeDisabled();
    expect(errors).toEqual([]);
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
