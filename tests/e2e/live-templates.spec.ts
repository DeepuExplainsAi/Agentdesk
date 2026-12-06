import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

test('both original prebuilt templates install and uninstall through the catalog at three widths without sending a model request', async ({
  browser,
}) => {
  test.setTimeout(180000);
  const host = await auditServer('live-template-contract');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  const data = await fixtures(context.request, host.base, true);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  mkdirSync('artifacts/round12', { recursive: true });
  try {
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const size of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      await page.goto(host.base);
      await page.locator('.page-rail').waitFor();
      await states
        .find((s) => s.id === 'marketplace-local-catalog')!
        .open({ page, base: host.base, ...data });
      const dialog = page.getByRole('dialog');
      for (const name of ['Chief of staff', 'Dr Eggbot']) {
        await dialog.getByRole('button', { name: 'Install ' + name, exact: true }).click();
        await expect(
          dialog.getByRole('button', { name: 'Update ' + name, exact: true }),
        ).toBeVisible();
        await expect
          .poll(async () =>
            (await data.api('workspace.snapshot')).agents.some((a: any) => a.name === name),
          )
          .toBe(true);
      }
      const axe = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      expect(axe.violations).toEqual([]);
      expect((await auditPage(page)).findings).toEqual([]);
      await page.screenshot({ path: `artifacts/round12/catalog-${size.width}.png` });
      await page.reload();
      await page.locator('.page-rail').waitFor();
      await states
        .find((s) => s.id === 'marketplace-local-catalog')!
        .open({ page, base: host.base, ...data });
      for (const name of ['Chief of staff', 'Dr Eggbot']) {
        await dialog.getByRole('button', { name: 'Uninstall ' + name, exact: true }).click();
        await expect(
          dialog.getByRole('button', { name: 'Install ' + name, exact: true }),
        ).toBeVisible();
      }
    }
    const snapshot = await data.api('workspace.snapshot');
    expect(snapshot.deliveries).toHaveLength(data.state.deliveries.length);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    host.close();
  }
});
