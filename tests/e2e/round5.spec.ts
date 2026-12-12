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

test('Round 5 real file inputs import ZIP skills and restore a secret-free bundle into an empty workspace without async event errors', async ({
  browser,
}) => {
  test.setTimeout(90000);
  const source = await auditServer('round5-import-source'),
    target = await auditServer('round5-import-target');
  const from = await browser.newContext({ extraHTTPHeaders: { Origin: source.base } }),
    to = await browser.newContext({ extraHTTPHeaders: { Origin: target.base } });
  const errors: string[] = [];
  try {
    const data = await fixtures(from.request, source.base, false);
    await data.api('agent.create', { name: 'Backup fixture agent' });
    const skill = await data.api('skill.save', {
      name: 'uploaded-fixture',
      description: 'Real ZIP input',
      content: 'Fixture skill body',
      agentIds: [],
    });
    const zip = await data.api('skill.export', { id: skill.id });
    await data.api('skill.delete', { id: skill.id });
    const page = await from.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(source.base);
    await page
      .getByRole('navigation', { name: 'Pages' })
      .getByRole('button', { name: 'Library', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Library sections' })
      .getByRole('button', { name: 'Skills', exact: true })
      .click();
    await page.getByLabel('Import skill ZIP', { exact: true }).setInputFiles({
      name: 'fixture.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(zip.base64, 'base64'),
    });
    await expect
      .poll(async () =>
        (await data.api('workspace.snapshot')).skills.some(
          (s: any) => s.name === 'uploaded-fixture',
        ),
      )
      .toBe(true);
    await expect(page.getByLabel('Import skill ZIP', { exact: true })).toHaveValue('');
    const backup = await data.api('workspace.backup');
    const destination = await fixtures(to.request, target.base, false);
    const restore = await to.newPage();
    restore.on('pageerror', (e) => errors.push(e.message));
    await restore.goto(target.base);
    await restore.getByRole('button', { name: /^Use free models/ }).click();
    await restore.getByRole('button', { name: 'Settings', exact: true }).click();
    const input = restore.getByLabel('Import workspace backup', { exact: true });
    await input.setInputFiles({
      name: 'fixture.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await expect(restore.getByRole('region', { name: 'Review import' })).toBeVisible();
    expect((await destination.api('workspace.snapshot')).agents).toHaveLength(0);
    await restore.getByRole('button', { name: 'Apply reviewed import', exact: true }).click();
    await expect
      .poll(async () => (await destination.api('workspace.snapshot')).agents[0]?.name)
      .toBe('Backup fixture agent');
    await expect(input).toHaveValue('');
    await input.setInputFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from('not-json'),
    });
    await expect(restore.getByRole('alert')).toContainText('Invalid backup JSON');
    await expect(input).toHaveValue('');
    expect(errors).toEqual([]);
  } finally {
    try {
      await Promise.allSettled([from.close(), to.close()]);
    } finally {
      source.close();
      target.close();
    }
  }
});
