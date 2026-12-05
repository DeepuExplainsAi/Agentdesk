import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

test('classic/new token flip preserves behavior and new identity passes both themes at three sizes', async ({
  browser,
}) => {
  test.setTimeout(240000);
  const host = await auditServer('identity-flip');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    await page.goto(host.base);
    await page.locator('.page-rail').waitFor();
    const before = (await data.api('workspace.snapshot')).agents.length;
    const font = async () => page.evaluate(() => getComputedStyle(document.body).fontFamily);
    const modern = await font();
    expect(modern).toContain('Manrope');
    await page.evaluate(() => (document.documentElement.dataset.design = 'classic'));
    expect(await font()).not.toBe(modern);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Settings sections' })).toBeVisible();
    await page.evaluate(() => delete document.documentElement.dataset.design);
    expect(await font()).toBe(modern);
    expect((await data.api('workspace.snapshot')).agents.length).toBe(before);
    for (const design of ['classic', 'modern']) {
      for (const theme of ['dark', 'light']) {
        for (const size of [
          { width: 1440, height: 900 },
          { width: 1024, height: 768 },
          { width: 390, height: 844 },
        ]) {
          await page.setViewportSize(size);
          for (const id of ['appearance-controls', 'browser-profile', 'workflow-triggers']) {
            await page.goto(host.base);
            await page.locator('.page-rail').waitFor();
            await page.evaluate(
              ({ theme, design }) => {
                document.documentElement.dataset.theme = theme;
                document.documentElement.dataset.design = design;
              },
              { theme, design },
            );
            await states.find((s) => s.id === id)!.open({ page, base: host.base, ...data });
            const geometry = await auditPage(page);
            expect(geometry.findings, `${id} ${design} ${theme} ${size.width}`).toEqual([]);
            const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
            expect(axe.violations, `${id} ${design} ${theme} ${size.width}`).toEqual([]);
          }
        }
      }
    }
  } finally {
    await context.close();
    host.close();
  }
});
