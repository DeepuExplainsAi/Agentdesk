// Batch 25 review 7: the Vault form's focus cycle, once the item is saved, holds Close and Refresh only.
// Opens Vault on a fresh profile with one agent, saves an item, then presses Tab through the dialog and
// records each focused control. Every stop must be Close dialog or Refresh; disabled controls are skipped.
// Usage: npx tsx scripts/r19-21/batch25-r7-vault-focus-check.mts <1440|390> <tag>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-r7-vault-focus.md';
mkdirSync(shots, { recursive: true });
const lines: string[] = [];
const say = (l: string) => {
  lines.push(l);
  console.log(l);
};
const fake = await startFakeProvider();
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  const call = commandCaller(page);
  const saved = await call('provider.save', {
    name: 'Fixture provider',
    baseUrl: `http://127.0.0.1:${fake.port}/v1`,
    enabled: true,
    models: ['fixture-model'],
    apiKey: 'fixture-key',
  });
  await call('agent.create', { name: 'Lead', provider: saved.body?.id as string, model: 'fixture-model' });
  const vault = page.getByRole('button', { name: /^Vault$/ });
  if ((await vault.count()) === 0) {
    await page.getByRole('button', { name: 'More pages' }).first().click();
    await page.waitForTimeout(400);
  }
  await page.getByRole('button', { name: /^Vault$/ }).first().click();
  await page.waitForTimeout(800);
  const add = page.getByRole('button', { name: 'Add item' });
  const addNames = await page.locator('button').evaluateAll((els) =>
    els.map((e) => (e.textContent || '').trim()).filter(Boolean).slice(0, 60),
  );
  say('vault buttons: ' + addNames.join(' | '));
  await add.click();
  await page.waitForTimeout(400);
  await page.getByRole('textbox', { name: 'Name' }).first().fill('Probe item');
  await page.locator('input[type="password"]').first().fill('probe-secret-value');
  // Make only the post-save snapshot refresh fail, so the form stays open in its applied state.
  await page.route('**/api/command', async (route) => {
    const body = route.request().postData() || '';
    if (body.includes('workspace.snapshot')) await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'refresh failed (probe)' }) });
    else await route.continue();
  });
  await page.getByRole('button', { name: 'Save securely' }).click();
  await page.getByText(/Item saved\. Refresh/).waitFor({ timeout: 20000 }).catch(async (e) => {
    const alerts = await page.locator('[role="alert"]').allTextContents();
    const dialogText = await page.locator('[role="dialog"]').last().innerText().catch(() => '');
    say('save did not apply; alerts: ' + JSON.stringify(alerts) + ' dialog: ' + dialogText.slice(0, 300).replace(/\n/g, ' / '));
    throw e;
  });
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => ({
    dialogs: Array.from(document.querySelectorAll('[role="dialog"]')).map((d) => d.getAttribute('aria-label')),
    active: (document.activeElement as HTMLElement | null)?.tagName + ':' + ((document.activeElement as HTMLElement | null)?.textContent || '').trim().slice(0, 40),
  }));
  say('before first Tab: ' + JSON.stringify(before));
  const stops: string[] = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    stops.push(
      await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        return e ? `${e.tagName}:${e.getAttribute('aria-label') || e.textContent?.trim() || ''}` : 'none';
      }),
    );
  }
  say(`focus stops: ${JSON.stringify(stops)}`);
  const allowed = stops.every((s) => /Close dialog|Refresh/.test(s));
  await page.screenshot({ path: `${shots}/batch25-r7-vault-${width}-${tag}.png` });
  ok = allowed;
  say(`result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say('error: ' + (error as Error).message);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, lines.join('\n') + '\n', { flag: 'a' });
}
process.exit(ok ? 0 : 1);
