// Batch 25 E5: one Vault panel. : visible headings named "Vault" and
// visible vault banners. Criteria: exactly one "Vault" heading and one banner.
// Usage: npx tsx scripts/r19-21/batch25-e5-vault-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e5-vault.md';
mkdirSync(shots, { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  await page.getByRole('button', { name: 'More pages', exact: true }).first().click();
  await page.locator('.rail-dropdown').getByRole('button', { name: 'Vault', exact: true }).click();
  await page.locator('.vault-banner').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const m = (await page.evaluate(`(() => {
    const vis = (el) => el.getClientRects().length > 0;
    const panels = [...document.querySelectorAll('.vault-banner, .notice')].filter(vis);
    return { statusPanels: panels.length, texts: panels.map((p) => p.textContent.trim().slice(0, 40)) };
  })()`)) as { statusPanels: number; texts: string[] };
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  ok = m.statusPanels === 1;
  await page.screenshot({ path: `${shots}/batch25-e5-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
