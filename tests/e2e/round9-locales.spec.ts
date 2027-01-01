import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';
import { browserLoginFixture } from '../fixtures/browser-login-server';

const catalogs = Object.fromEntries(
  ['en', 'hi', 'es', 'de'].map((locale) => [
    locale,
    JSON.parse(readFileSync('src/locales/' + locale + '.json', 'utf8')),
  ]),
) as Record<string, Record<string, string>>;
const en = catalogs.en;
const key = (text: string) => {
  const entry = Object.entries(en).find(([, value]) => value.trim() === text);
  if (!entry) throw Error('Test label not registered: ' + text);
  return entry[0] as keyof typeof en;
};
test('translated navigation and authored catalogs preserve machine settings in all four languages', async ({
  browser,
}) => {
  test.setTimeout(480000);
  const host = await auditServer('locale-journey');
  try {
    for (const locale of ['en', 'hi', 'es', 'de'] as const) {
      const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
      const errors: string[] = [];
      try {
        const { api } = await fixtures(context.request, host.base, true);
        await context.addInitScript((locale) => {
          localStorage.setItem('agentdesk:started', 'yes');
          localStorage.setItem('agentdesk:language', locale);
        }, locale);
        const page = await context.newPage();
        page.setDefaultTimeout(15000);
        page.on('pageerror', (error) => errors.push(error.message));
        const text = (message: string) => catalogs[locale][key(message)].trim();
        for (const size of [
          { width: 1440, height: 900 },
          { width: 390, height: 844 },
        ]) {
          await page.setViewportSize(size);
          await page.goto(host.base);
          await page.locator('.page-rail').waitFor();
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await page.keyboard.press('Control+Shift+A');
          for (const message of [
            'Inbox Helper',
            'Trip Planner',
            'Personal Organizer',
            'Shopping Scout',
            'Drafts replies and keeps follow-ups from slipping.',
          ])
            await expect(
              page.locator('.creating-agent').getByText(text(message), { exact: true }),
            ).toBeVisible();
          expect(
            (await auditPage(page)).findings,
            `${locale}:${size.width}:agent suggestions`,
          ).toEqual([]);
          await page.locator('.creating-agent header button').click();

          await page.getByRole('button', { name: text('Settings'), exact: true }).click();
          const nav = page.getByRole('navigation', { name: text('Settings sections') });
          await nav.getByRole('button', { name: text('Appearance'), exact: true }).click();
          const theme = page.getByLabel(text('Color theme'), { exact: true });
          await theme.selectOption('light');
          await expect(theme).toHaveValue('light');
          await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
          await theme.selectOption('dark');
          await nav.getByRole('button', { name: text('App behavior'), exact: true }).click();
          await expect(page.getByText(text('Start and quit'), { exact: true })).toBeVisible();
          expect(
            (await auditPage(page)).findings,
            `${locale}:${size.width}:native settings`,
          ).toEqual([]);
          expect(
            (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
            `${locale}:${size.width}`,
          ).toEqual([]);
          await nav.getByRole('button', { name: text('Notifications'), exact: true }).click();
          await page.getByRole('button', { name: text('Needs me'), exact: true }).click();
          await expect
            .poll(async () => (await api('workspace.snapshot')).settings.notificationLevel)
            .toBe('needs-me');
          expect(
            (await auditPage(page)).findings,
            `${locale}:${size.width}:notification choices`,
          ).toEqual([]);
          await nav.getByRole('button', { name: text('Profile'), exact: true }).click();
          for (const message of [
            'Tokens',
            'Reported tokens only; unreported usage excluded',
            'Active days',
            'Stored locally',
            'Authenticated local account',
          ])
            await expect(
              page.locator('.profile-stats').getByText(text(message), { exact: true }),
            ).toBeVisible();
          expect(
            (await auditPage(page)).findings,
            `${locale}:${size.width}:profile activity`,
          ).toEqual([]);
          await page.getByRole('button', { name: text('Close dialog'), exact: true }).click();
          for (const name of ['Workflows', 'Library', 'Team', 'Marketplace', 'Vault']) {
            const rail = page.getByRole('navigation', { name: text('Pages'), exact: true });
            const target = rail.getByRole('button', { name: text(name), exact: true });
            if (await target.isVisible()) await target.click();
            else {
              await page.getByRole('button', { name: text('More pages'), exact: true }).click();
              await page
                .locator('.rail-dropdown')
                .getByRole('button', { name: text(name), exact: true })
                .click();
            }
            if (name === 'Vault')
              for (const message of ['All items', 'Logins', 'API keys', 'Contacts', 'Cards'])
                await expect(
                  page
                    .locator('.list-toolbar .segment')
                    .getByRole('button', { name: text(message) }),
                ).toBeVisible();
            await page.mouse.move(3, 3);
            await page.waitForTimeout(80);
            expect((await auditPage(page)).findings, `${locale}:${size.width}:${name}`).toEqual([]);
          }
          await page.goto(host.base);
          await page.locator('.page-rail').waitFor();
          if (!(await page.locator('.agent-hit').first().isVisible()))
            await page.getByRole('button', { name: text('Toggle sidebar'), exact: true }).click();
          await page.locator('.agent-hit').first().click();
          await page.locator('.message').first().hover();
          await page
            .getByRole('button', { name: text('More message actions'), exact: true })
            .first()
            .click();
          for (const message of ['Like', 'Heart', 'Idea'])
            await expect(page.locator('.message-more-menu')).toContainText(text(message));
          await page
            .getByRole('button', { name: text('More message actions'), exact: true })
            .first()
            .click();
          await page.locator('.agent-title').click();
          await page
            .locator('.editing-agent')
            .getByRole('button', { name: text('Advanced'), exact: true })
            .click();
          for (const message of [
            'Agent starts new chats',
            'At 75% of the history budget, keep the previous chat in a thread and start fresh. Active or queued work finishes first.',
            'Show the plan before long tasks',
            'For direct tasks of 240 characters or more, review a host-generated checklist and approve before execution. Editing requires fresh approval.',
          ])
            await expect(
              page.locator('.side-panel').getByText(text(message), { exact: true }),
            ).toBeVisible();
          await expect(
            page
              .locator('.side-panel')
              .getByRole('switch', { name: text('Agent starts new chats'), exact: true }),
          ).toBeEnabled();
          expect(
            (await auditPage(page)).findings,
            `${locale}:${size.width}:advanced panel`,
          ).toEqual([]);
          expect(
            (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
            `${locale}:${size.width}:advanced panel`,
          ).toEqual([]);
          await page.getByRole('button', { name: text('Close side panel'), exact: true }).click();
          await page.locator('.agent-title').click();
          await page
            .locator('.editing-agent')
            .getByRole('button', { name: text('Apps'), exact: true })
            .click();
          for (const message of [
            'Custom HTTP connection',
            'Owner endpoint, bounded JSON POST, explicit per-agent grant.',
            'Custom command connection',
            'Hosted messaging bridge',
            'A hosted message relay requires an independently configured external account service.',
          ])
            await expect(
              page.locator('.side-panel').getByText(text(message), { exact: true }),
            ).toBeVisible();
          expect(
            (await auditPage(page)).findings,
            `${locale}:${size.width}:connection catalog`,
          ).toEqual([]);
        }
        expect(errors, locale).toEqual([]);
      } finally {
        await context.close();
      }
    }
  } finally {
    host.close();
  }
});

test('secure host card is accessible and snapshot refreshes do not refocus the same browser tab repeatedly', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const login = await browserLoginFixture();
  const host = await auditServer('secure-card', { AGENTDESK_AUDIT_LOGIN_ORIGIN: login.base });
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    let focusCalls = 0;
    page.on('request', (request) => {
      try {
        if (request.postDataJSON()?.command === 'browser.focus') focusCalls++;
      } catch {}
    });
    await states
      .find((state) => state.id === 'browser-secure-input')!
      .open({ page, base: host.base, ...data, login });
    await page.waitForTimeout(500);
    const initial = focusCalls;
    await data.api('settings.update', { workspaceName: 'Refreshed secure fixture' });
    await page.waitForTimeout(500);
    expect(focusCalls).toBe(initial);
    expect(initial).toBeLessThanOrEqual(2);
    for (const size of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto(host.base);
      await page.locator('.page-rail').waitFor();
      await states
        .find((state) => state.id === 'browser-secure-input')!
        .open({ page, base: host.base, ...data, login });
      await page.mouse.move(3, 3);
      expect((await auditPage(page)).findings).toEqual([]);
      expect(
        (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
      ).toEqual([]);
    }
  } finally {
    host.close();
    await context.close();
    await login.close();
  }
});

test('workflow autosave waits for quiet edits, serializes in-flight saves, preserves fresh edits across snapshots and reloads conflicts', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const host = await auditServer('serialized-workflow');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let release: (() => void) | undefined;
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    await page
      .getByRole('navigation', { name: 'Pages', exact: true })
      .getByRole('button', { name: 'Workflows', exact: true })
      .click();
    const field = page.getByLabel('Step name', { exact: true }).first();
    await field.waitFor();
    let requests = 0,
      active = 0,
      peak = 0;
    await page.route('**/api/command', async (route) => {
      if (route.request().postDataJSON()?.command !== 'workflow.save') return route.continue();
      requests++;
      active++;
      peak = Math.max(peak, active);
      const response = await route.fetch();
      if (requests === 1)
        await new Promise<void>((r) => {
          release = r;
        });
      active--;
      await route.fulfill({ response });
    });
    await field.fill('First unsaved title');
    await page.waitForTimeout(200);
    expect(requests).toBe(0);
    await expect.poll(() => requests).toBe(1);
    await expect.poll(() => !!release).toBe(true);
    await field.fill('Second newer title');
    await data.api('settings.update', { workspaceName: 'Unrelated snapshot during save' });
    await page.waitForTimeout(500);
    expect(requests).toBe(1);
    await expect(field).toHaveValue('Second newer title');
    release!();
    release = undefined;
    await expect.poll(() => requests).toBe(2);
    await expect(page.getByText('All changes saved', { exact: true })).toBeVisible();
    expect(peak).toBe(1);
    let snapshot = await data.api('workspace.snapshot');
    const workflow = snapshot.workflows.find(
      (w: any) => w.graph.nodes[0]?.name === 'Second newer title',
    );
    expect(workflow).toBeTruthy();
    const externalGraph = structuredClone(workflow.graph);
    externalGraph.nodes[0].name = 'External concurrent title';
    await data.api('workflow.save', {
      id: workflow.id,
      name: workflow.name,
      revision: workflow.revision,
      graph: externalGraph,
    });
    await field.fill('Stale local title');
    await expect(field).toHaveValue('External concurrent title', { timeout: 15000 });
    snapshot = await data.api('workspace.snapshot');
    expect(snapshot.workflows.find((w: any) => w.id === workflow.id).graph.nodes[0].name).toBe(
      'External concurrent title',
    );
  } finally {
    release?.();
    host.close();
    await context.close();
  }
});
