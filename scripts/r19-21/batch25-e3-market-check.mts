// Batch 25 E3 entry probe: Marketplace > first template > "Add agent" opens the new agent's thread.
// Criteria: the Marketplace list is gone and the composer is visible.
// Usage: npx tsx scripts/r19-21/batch25-e3-market-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e3-entry.md';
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
  await page.getByRole('button', { name: 'Marketplace', exact: true }).first().click();
  await page
    .locator('.marketplace-tabs button')
    .filter({ hasText: /^Agents/ })
    .first()
    .click();
  await page.locator('.market-agent-hit').first().waitFor({ timeout: 20000 });
  await page.locator('.market-agent-hit').first().click();
  await page
    .locator('.modal-footer')
    .getByRole('button', { name: 'Add agent', exact: true })
    .click();
  await page.waitForTimeout(2000);
  const m = (await page.evaluate(`(() => {
    const vis = (el) => !!el && el.getClientRects().length > 0;
    const list = document.querySelector('.market-agent-list');
    const composer = document.querySelector('form.composer');
    return { marketplaceListVisible: vis(list), composer: vis(composer), placeholder: composer?.querySelector('textarea')?.getAttribute('placeholder') || '' };
  })()`)) as { marketplaceListVisible: boolean; composer: boolean; placeholder: string };
  say(`${width} ${tag} marketplace measure: ${JSON.stringify(m)}`);
  ok = !m.marketplaceListVisible && m.composer;
  await page.screenshot({ path: `${shots}/batch25-e3-market-${width}-${tag}.png` });
  say(`${width} ${tag} marketplace result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
