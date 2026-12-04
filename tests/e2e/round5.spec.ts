import { test, expect } from '@playwright/test';
import { auditServer } from '../../scripts/audit/server';
import { fixtures } from '../../scripts/audit/catalog';

test('Round 5 folders keyboard ordering, browser voice and indexed conversation search', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const host = await auditServer('round5-browser');
  const context = await browser.newContext({ extraHTTPHeaders: { Origin: host.base } });
  try {
    const data = await fixtures(context.request, host.base, true);
    await context.addInitScript(() => {
      (window as any).__spoken = [];
      (window as any).SpeechRecognition = class {
        onresult: any;
        onend: any;
        start() {
          this.onresult({ results: [[{ transcript: 'Browser fixture dictation' }]] });
          this.onend();
        }
        abort() {}
      };
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          cancel() {},
          speak(utterance: any) {
            (window as any).__spoken.push(utterance.text);
          },
        },
      });
    });
    const page = await context.newPage();
    await page.goto(host.base);
    await page.getByRole('button', { name: 'New chat', exact: true }).click();
    await page.getByRole('button', { name: 'New folder', exact: true }).click();
    await page.getByLabel('Folder name', { exact: true }).fill('Keyboard work');
    await page.getByRole('button', { name: 'Create folder', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Delete Keyboard work', exact: true }),
    ).toBeVisible();
    const first = data.state.agents[0];
    const move = page.getByRole('button', { name: `Move ${first.name} down`, exact: true });
    await move.focus();
    await page.keyboard.press('Enter');
    await expect
      .poll(
        async () =>
          (await data.api('workspace.snapshot')).agents.find((a: any) => a.id === first.id).order,
      )
      .toBe(1);
    await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
    await page.getByRole('button', { name: `Open ${first.name}`, exact: true }).click();
    await page
      .getByRole('button', { name: 'Create prompt with voice (browser-based)', exact: true })
      .click();
    await expect(
      page.getByRole('textbox', { name: `Message ${first.name}`, exact: true }),
    ).toHaveValue('Browser fixture dictation');
    await page.locator('.message.assistant').first().hover();
    await page.getByRole('button', { name: 'More message actions', exact: true }).first().click();
    await page.getByRole('button', { name: 'Read aloud · Browser speech', exact: true }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__spoken.length)).toBe(1);
    await page.getByRole('button', { name: 'Search messages', exact: true }).click();
    const search = page.locator('.message-search input');
    let searches = 0;
    page.on('request', (r) => {
      if (r.postData()?.includes('message.search')) searches++;
    });
    await search.fill('Offline demo');
    await expect(page.locator('.message.assistant').first()).toContainText('Offline demo');
    await page.waitForTimeout(700);
    expect(searches).toBe(1);
    await expect(page.locator('.message.assistant').first()).toBeVisible();
  } finally {
    await context.close();
    host.close();
  }
});
