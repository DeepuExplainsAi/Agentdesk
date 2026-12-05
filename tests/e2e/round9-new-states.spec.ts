import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

test('new permission and named-profile surfaces have no accessibility or geometry findings at three widths', async ({
  browser,
}) => {
  test.setTimeout(120000);
  const host = await auditServer('new-states-accessibility');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true, false, true);
    const agent = data.state.agents[0];
    await data.api('agent.update', { id: agent.id, avatarStyle: 'outline', avatarEyes: 2 });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const size of [
      { width: 1440, height: 900 },
      { width: 1024, height: 768 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(size);
      for (const id of ['team-agent-permissions', 'browser-profile-named']) {
        await page.goto(host.base);
        await page.locator('.page-rail').waitFor();
        const avatar = page.locator('.agent-hit[title=' + JSON.stringify(agent.name) + '] .avatar');
        const expandSidebar = (await avatar.count()) === 0;
        if (expandSidebar)
          await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
        await expect(avatar).toHaveAttribute('data-finish', 'outline');
        await expect(avatar.locator('svg path').nth(2)).toHaveAttribute(
          'd',
          'M19 30L23 24L27 30ZM37 30L41 24L45 30Z',
        );
        if (expandSidebar)
          await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
        await states.find((state) => state.id === id)!.open({ page, base: host.base, ...data });
        await page.mouse.move(3, 3);
        expect((await auditPage(page)).findings, `${id}:${size.width}`).toEqual([]);
        expect(
          (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
          `${id}:${size.width}`,
        ).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
  } finally {
    host.close();
    await context.close();
  }
});
