// Batch 25 C3 (downloads): a download is a real effect, but the page shows nothing after it.
// Each control must start a download AND show a visible line that says so.
// Controls: Settings > General "Export diagnostics"; Usage "Export recorded usage CSV".
// Usage: npx tsx scripts/r19-21/batch25-c3-download-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-c3-download.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

const statusTexts = (page: Page) =>
  page.evaluate(
    `[...document.querySelectorAll('[role="status"]')].map((e) => e.textContent.trim()).filter(Boolean)`,
  ) as Promise<string[]>;

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let allOk = true;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  const cases = [
    {
      id: 'export-diagnostics',
      go: async () => {
        await openSettings(page);
        await page
          .locator('.settings-layout nav button')
          .filter({ hasText: /^General$/ })
          .first()
          .click({ timeout: 8000 });
        await page.waitForTimeout(400);
      },
      button: 'Export diagnostics',
    },
    {
      id: 'export-usage-csv',
      go: async () => {
        await page.goto(stack.webUrl);
        await page.waitForTimeout(1500);
        await page.getByRole('button', { name: 'Usage', exact: true }).first().click();
        await page.waitForTimeout(800);
      },
      button: 'Export recorded usage CSV',
    },
  ];
  for (const c of cases) {
    let ok = false;
    let seen: string[] = [];
    let downloaded = false;
    try {
      await c.go();
      const btn = page.getByRole('button', { name: c.button, exact: true }).first();
      await btn.waitFor({ timeout: 10000 });
      const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 8000 }).catch(() => null),
        btn.click(),
      ]);
      downloaded = !!dl;
      const deadline = Date.now() + 3000;
      while (Date.now() < deadline) {
        seen = await statusTexts(page);
        if (seen.includes('Download started')) break;
        await page.waitForTimeout(150);
      }
      ok = downloaded && seen.includes('Download started');
      await page.screenshot({ path: `${shots}/batch25-c3-${c.id}-${width}-${tag}.png` });
    } catch (error) {
      say(`${width} ${tag} ${c.id} error: ${(error as Error).message.split('\n')[0]}`);
    }
    say(
      `${width} ${tag} ${c.id}: download=${downloaded} status=${JSON.stringify(seen)} expect="Download started" ${ok ? 'PASS' : 'FAIL'}`,
    );
    allOk = allOk && ok;
  }
  say(`${width} ${tag} result: ${allOk ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
  allOk = false;
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(allOk ? 0 : 1);
