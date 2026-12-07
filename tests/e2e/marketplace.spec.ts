import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { readFileSync } from 'node:fs';
const de: Record<string, string> = JSON.parse(readFileSync('src/locales/de.json', 'utf8'));

test('custom marketplace connection focus uses its localized field rather than an English document query', async ({
  browser,
}) => {
  const host = await auditServer('marketplace-localized');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    await fixtureLogin(context.request, host.base);
    await context.addInitScript(() => {
      localStorage.setItem('agentdesk:language', 'de');
      localStorage.setItem('agentdesk:started', 'yes');
    });
    const page = await context.newPage();
    await page.goto(host.base);
    await page
      .locator('.page-rail')
      .getByRole('button', { name: de.mc608981d8d68, exact: true })
      .click();
    await page.getByRole('button', { name: de.m376b7b536bdd, exact: true }).click();
    await expect(page.getByRole('textbox', { name: de.m686d4d5d8ecd, exact: true })).toBeFocused();
    await expect(page.locator('.topbar')).toBeInViewport({ ratio: 1 });
    const tabs = page.locator('.marketplace-tabs');
    await tabs.getByRole('button', { name: de.m279b44d2ab4b, exact: true }).click();
    await tabs.getByRole('button', { name: de.m89dd748442c1, exact: true }).click();
    await expect(
      page.getByRole('textbox', { name: de.m686d4d5d8ecd, exact: true }),
    ).not.toBeFocused();
  } finally {
    await context.close();
    host.close();
  }
});

import { nav } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';
const en: Record<string, string> = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
for (const width of [1440, 1024, 390])
  test(`marketplace categories, saved connection and install recovery at ${width}`, async ({
    browser,
  }, testInfo) => {
    const host = await auditServer('marketplace-journey');
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
    });
    try {
      const session = await fixtureLogin(context.request, host.base);
      const api = async (command: string, input: unknown = {}) => {
        const response = await context.request.post(host.base + '/api/command', {
          headers: { 'X-CSRF-Token': session.csrf },
          data: { command, input },
        });
        expect(response.ok(), await response.text()).toBe(true);
        return (await response.json()).result;
      };
      const agent = await api('agent.create', { name: 'Catalog teammate' });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await nav(page, 'Marketplace');
      const search = page.getByRole('textbox', { name: 'Search marketplace', exact: true });
      const clear = page.getByRole('button', { name: 'Clear marketplace filters', exact: true });
      await page.getByRole('button', { name: 'See all Local connections', exact: true }).click();
      await expect(page.locator('.connector-card')).toHaveCount(2);
      await expect(page.locator('.connector-group h3')).toHaveText('Local connections (2)');
      await search.fill('No such catalog item');
      await expect(
        page.getByRole('heading', { name: 'No matching items', exact: true }),
      ).toBeVisible();
      await clear.click();
      const disabled = page.locator('[data-connector=hosted-bridge]').getByRole('button');
      await expect(disabled).toBeDisabled();
      await page.locator('[data-connector=custom-command]').getByRole('button').click();
      await expect(
        page.getByRole('textbox', { name: en.m44f9434381cd, exact: true }),
      ).toBeFocused();
      await page.getByRole('button', { name: 'Add custom', exact: true }).click();
      const connectionName = page.getByRole('textbox', { name: 'Connection name', exact: true });
      await expect(connectionName).toBeFocused();
      await connectionName.fill('Version helper');
      await page
        .getByRole('combobox', { name: 'Connection kind', exact: true })
        .selectOption('command');
      await page
        .getByRole('textbox', { name: en.m44f9434381cd, exact: true })
        .fill(process.execPath);
      const args = page.getByRole('textbox', { name: 'Connection arguments JSON', exact: true });
      await args.fill('[bad');
      await page
        .getByRole('combobox', { name: 'Connection agent grant', exact: true })
        .selectOption(agent.id);
      const save = page.getByRole('button', { name: 'Save custom connection', exact: true });
      await save.click();
      await expect(page.getByRole('alert')).toContainText(en.m4e4da2cad183);
      await args.fill('["--version"]');
      let failing = 'connection.save';
      await page.route('**/api/command', async (route) => {
        if (route.request().postDataJSON()?.command === failing)
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Local catalog operation interrupted' }),
          });
        else await route.continue();
      });
      await save.click();
      await expect(page.getByRole('alert')).toContainText('Local catalog operation interrupted');
      await expect(connectionName).toHaveValue('Version helper');
      expect((await api('connection.list')).connections).toHaveLength(0);
      await expect(
        page.getByRole('combobox', { name: 'Connection agent grant', exact: true }),
      ).toHaveValue(agent.id);
      failing = '';
      await save.click();
      await expect(
        page.getByRole('button', { name: 'Invoke Version helper', exact: true }),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Invoke Version helper', exact: true }).click();
      await expect(page.locator('.marketplace-connections pre')).toContainText(/^v\d+/);
      await page.getByRole('button', { name: /Disable.*Version helper/ }).click();
      await expect(
        page.getByRole('button', { name: 'Invoke Version helper', exact: true }),
      ).toBeDisabled();
      failing = 'connection.list';
      await page.reload();
      await nav(page, 'Marketplace');
      await expect(page.getByRole('alert')).toContainText('Local catalog operation interrupted');
      await page.screenshot({ path: testInfo.outputPath('load-error.png') });
      failing = '';
      await page.getByRole('button', { name: 'Retry loading', exact: true }).click();
      await page.getByRole('button', { name: /Enable.*Version helper/ }).click();
      await expect(
        page.getByRole('button', { name: 'Invoke Version helper', exact: true }),
      ).toBeEnabled();
      expect((await api('connection.list')).connections).toHaveLength(1);
      await page.screenshot({ path: testInfo.outputPath('connection.png') });
      const tabs = page.locator('.marketplace-tabs');
      await tabs.getByRole('button', { name: /^Agents/ }).click();
      await search.fill('research');
      const row = page.locator('.market-agent-list > div').first();
      await expect(page.locator('.market-agent-list > div')).toHaveCount(1);
      failing = 'marketplace.install';
      await row.getByRole('button', { name: en.md3e039d4537a, exact: true }).click();
      await expect(page.getByRole('alert')).toContainText('Local catalog operation interrupted');
      expect((await api('workspace.snapshot')).agents).toHaveLength(1);
      failing = '';
      await row.getByRole('button', { name: en.md3e039d4537a, exact: true }).click();
      await expect(row.getByRole('button', { name: en.m0600175af842, exact: true })).toBeVisible();
      expect((await api('workspace.snapshot')).agents).toHaveLength(2);
      await page.reload();
      await nav(page, 'Marketplace');
      await expect(search).toHaveValue('research');
      await expect(row.getByRole('button', { name: en.m0600175af842, exact: true })).toBeVisible();
      await row.getByRole('button', { name: en.m0600175af842, exact: true }).click();
      await expect(
        page.getByRole('textbox', { name: 'Message Research partner', exact: true }),
      ).toBeVisible();
      await nav(page, 'Marketplace');
      await clear.click();
      await tabs.getByRole('button', { name: /^Skills/ }).click();
      await page
        .getByRole('navigation', { name: 'Skill categories', exact: true })
        .getByRole('button', { name: 'Writing', exact: true })
        .click();
      await expect(page.locator('.skill-card')).toHaveCount(2);
      await search.fill('kind-edit');
      await expect(page.locator('.skill-card')).toHaveCount(1);
      await page
        .locator('.skill-card')
        .getByRole('button', { name: 'Add to agents', exact: true })
        .click();
      const modal = page.getByRole('dialog', { name: 'A little more capable', exact: true });
      await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page
        .locator('.skill-card')
        .getByRole('button', { name: 'Add to agents', exact: true })
        .click();
      await modal.getByRole('combobox', { name: 'Teammate', exact: true }).selectOption(agent.id);
      failing = 'marketplace.skill';
      await modal.getByRole('button', { name: 'Add skill', exact: true }).click();
      await expect(modal.getByRole('alert')).toContainText('Local catalog operation interrupted');
      await expect(modal.getByRole('combobox')).toHaveValue(agent.id);
      failing = '';
      let release = () => {};
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const holdSkill = async (route: import('@playwright/test').Route) => {
        if (route.request().postDataJSON()?.command === 'marketplace.skill') {
          await gate;
          await route.continue();
        } else await route.fallback();
      };
      await page.route('**/api/command', holdSkill);
      try {
        await modal.getByRole('button', { name: 'Add skill', exact: true }).click();
        await expect(modal.getByRole('button', { name: 'Add skill', exact: true })).toBeDisabled();
        await expect(modal.getByRole('button', { name: 'Cancel', exact: true })).toBeDisabled();
        await expect(modal.getByRole('combobox')).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(modal).toBeVisible();
        release();
        await expect(modal).toBeHidden();
      } finally {
        release();
        await page.unroute('**/api/command', holdSkill);
      }
      expect(
        (await api('workspace.snapshot')).skills.find(
          (skill: { name: string }) => skill.name === 'kind-edit',
        ).agentIds,
      ).toContain(agent.id);
      await page.reload();
      await nav(page, 'Marketplace');
      await expect(search).toHaveValue('kind-edit');
      await expect(
        page
          .getByRole('navigation', { name: 'Skill categories', exact: true })
          .getByRole('button', { name: 'Writing', exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.skill-card')).toHaveCount(1);
      await search.fill('No matching skill');
      await expect(
        page.getByRole('heading', { name: 'No matching items', exact: true }),
      ).toBeVisible();
      await clear.click();
      await expect(page.locator('.skill-card')).toHaveCount(6);
      expect((await auditPage(page)).findings).toEqual([]);
      expect(errors).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath('skills.png') });
    } finally {
      await context.close();
      host.close();
    }
  });
