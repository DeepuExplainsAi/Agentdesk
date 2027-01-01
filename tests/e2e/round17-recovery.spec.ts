import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtureLogin } from '../../scripts/audit/auth';
import { auditPage } from '../../scripts/audit/geometry';

for (const width of [1024, 390])
  test(`many-agent question announcements stay bounded in settings at ${width}`, async ({
    browser,
  }, info) => {
    const host = await auditServer('announcement-bounds');
    const context = await browser.newContext({
      viewport: { width, height: 844 },
      extraHTTPHeaders: { Origin: host.base },
    });
    try {
      const session = await fixtureLogin(context.request, host.base);
      for (let i = 0; i < 5; i++) {
        const response = await context.request.post(host.base + '/api/command', {
          headers: { 'X-CSRF-Token': session.csrf },
          data: {
            command: 'agent.create',
            input: { name: `A lengthy pending teammate name ${i}` },
          },
        });
        expect(response.ok()).toBe(true);
      }
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
      await page.goto(host.base);
      await page
        .locator('.page-rail')
        .getByRole('button', { name: 'Settings', exact: true })
        .click();
      const status = page.locator('.question-announcement[role=status]');
      await expect(status).toContainText('A lengthy pending teammate name 4: Questions 1');
      await expect(status).toHaveAttribute('aria-live', 'polite');
      const search = page.getByRole('textbox', { name: 'Search settings', exact: true });
      await search.focus();
      expect((await auditPage(page)).findings).toEqual([]);
      await expect(search).toBeFocused();
      await page.screenshot({ path: info.outputPath(`announcement-${width}.png`) });
    } finally {
      host.close();
      await context.close();
    }
  });

test('background close completion cannot unlock a newer capture after A C A selection', async ({
  browser,
}) => {
  const host = await auditServer('browser-close-generation');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  let releaseClose = () => {},
    releaseCapture = () => {};
  const closeGate = new Promise<void>((r) => (releaseClose = r));
  const captureGate = new Promise<void>((r) => (releaseCapture = r));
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
    const agent = await api('agent.create', { name: 'Tab owner' });
    const tabs: { id: string }[] = [];
    for (let i = 0; i < 3; i++) tabs.push(await api('browser.open', { agentId: agent.id }));
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.getByRole('button', { name: 'Open Tab owner', exact: true }).click();
    await page.getByRole('button', { name: 'Open pages', exact: true }).click();
    const strip = page.locator('.browser-tab-strip');
    const select = (index: number) =>
      strip.locator(':scope > div').nth(index).locator('button').first();
    const close = (index: number) =>
      strip.locator(':scope > div').nth(index).locator('button').last();
    await select(0).click();
    await expect(close(1)).toBeEnabled();
    let closeStarted = false,
      captureStarted = false,
      holdCapture = false;
    await page.route('**/api/command', async (route) => {
      const body = route.request().postDataJSON();
      if (body.command === 'browser.close' && body.input.id === tabs[1].id) {
        closeStarted = true;
        await closeGate;
      }
      if (holdCapture && body.command === 'browser.view' && body.input.id === tabs[0].id) {
        captureStarted = true;
        await captureGate;
      }
      await route.continue();
    });
    await close(1).click();
    await expect.poll(() => closeStarted).toBe(true);
    await select(2).click();
    holdCapture = true;
    await select(0).click();
    await expect.poll(() => captureStarted).toBe(true);
    releaseClose();
    await expect(strip.locator(':scope > div')).toHaveCount(2);
    await expect(close(0)).toBeDisabled();
    releaseCapture();
    await expect(close(0)).toBeEnabled();
  } finally {
    releaseClose();
    releaseCapture();
    host.close();
    await context.close();
  }
});
