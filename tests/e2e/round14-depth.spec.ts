import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { auditServer } from '../../scripts/audit/server';
import { fixtures, states, chat } from '../../scripts/audit/catalog';
import { auditPage } from '../../scripts/audit/geometry';

// Capture-before mode must run on the baseline source, never on an already edited UI.
test('depth surface capture harness and persisted language at three widths', async ({
  browser,
}) => {
  test.setTimeout(300000);
  const stage = process.env.ROUND14_CAPTURE === 'before' ? 'before' : 'after';
  const host = await auditServer('round14-' + stage);
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  const results: unknown[] = [];
  const errors: string[] = [];
  const out = 'artifacts/round14/' + stage;
  mkdirSync(out, { recursive: true });
  try {
    const data = await fixtures(context.request, host.base, true);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('agentdesk:started', 'yes'));
    for (const width of [1440, 1024, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      for (const id of [
        'depth-chat',
        'settings-appearance',
        'populated-team',
        'browser-populated',
        'command-provider-manager',
        'mcp-agent-approval',
        'populated-usage',
      ]) {
        if (id === 'browser-populated') {
          for (const tab of (await data.api('workspace.snapshot')).browserTabs)
            await data.api('browser.close', { id: tab.id });
        }
        await page.goto(host.base);
        await page.locator('.page-rail').waitFor();
        if (id === 'depth-chat') await chat({ page, base: host.base, ...data });
        else {
          const state = states.find((s) => s.id === id);
          expect(state, 'Registered surface: ' + id).toBeTruthy();
          await state!.open({ page, base: host.base, dataDir: host.dir, ...data });
        }
        if (stage === 'after' && id === 'populated-team')
          await page.locator('.team-depth').scrollIntoViewIfNeeded();
        if (stage === 'after') {
          const layout = await auditPage(page);
          expect(layout.findings).toEqual([]);
          const axe = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          expect(axe.violations).toEqual([]);
          results.push({
            id,
            width,
            findings: layout.findings,
            accessibilityViolations: axe.violations,
          });
          if (id === 'populated-team') await expect(page.locator('.team-depth')).toBeVisible();
          // No provider fixture supplies limits in these states: fabricated rings must not appear.
          await expect(page.locator('.reported-limit')).toHaveCount(0);
        }
        await page.screenshot({ path: out + '/' + id + '-' + width + '.png', fullPage: false });
      }
    }
    if (stage === 'after') {
      for (const language of ['fr', 'pt', 'it', 'ru', 'ar', 'ja', 'ko', 'zh']) {
        await page.evaluate((value) => {
          localStorage.setItem('agentdesk:language', value);
        }, language);
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('lang', language);
        await expect(page.locator('html')).toHaveAttribute(
          'dir',
          language === 'ar' ? 'rtl' : 'ltr',
        );
        await expect(page.locator('.page-rail')).toBeVisible();
      }
    }
    expect(errors).toEqual([]);
    writeFileSync(
      out + '/results.json',
      JSON.stringify({ stage, captures: 21, results, errors }, null, 2) + '\n',
    );
  } finally {
    await context.close();
    host.close();
  }
});
