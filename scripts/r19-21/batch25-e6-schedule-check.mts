// Batch 25 E6: one Schedule empty surface. With no routine (Calendar view): exactly one visible empty
// surface, no visible "Your routines" heading, and no calendar grid.
// Usage: npx tsx scripts/r19-21/batch25-e6-schedule-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e6-schedule.md';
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
  await page.locator('.page-rail button').filter({ hasText: 'Schedule' }).first().click();
  await page.waitForTimeout(1500);
  const m = (await page.evaluate(`(() => {
    const vis = (el) => !!el && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0;
    const surfaces = [...document.querySelectorAll('.empty-state, .schedule-intro')].filter(vis);
    const heading = [...document.querySelectorAll('h2')].find((h) => h.textContent.trim() === 'Your routines');
    const grid = document.querySelector('.calendar');
    return { emptySurfaces: surfaces.length, routinesHeadingVisible: vis(heading), gridShown: vis(grid) };
  })()`)) as { emptySurfaces: number; routinesHeadingVisible: boolean; gridShown: boolean };
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  ok = m.emptySurfaces === 1 && !m.routinesHeadingVisible && !m.gridShown;
  await page.screenshot({ path: `${shots}/batch25-e6-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
