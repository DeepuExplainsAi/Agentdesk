// Batch 25 B4: Marketplace toolbar at category All shows the soonAllShown note inside the toolbar, and the
// toolbar is screenshotted at 1440 and 390. Usage: npx tsx scripts/r19-21/batch25-b4-toolbar-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-b4-toolbar.md';
mkdirSync(shots, { recursive: true });
const NOTE: string = JSON.parse(readFileSync('src/locales/en.json', 'utf8')).soonAllShown;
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
  const toolbar = page.locator('.market-category-toolbar');
  await toolbar.first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  const note = toolbar.locator('.soon-reason');
  const text = (await note.count()) ? (await note.first().textContent())?.trim() : null;
  const box = await toolbar.first().boundingBox();
  say(
    `${width} ${tag} toolbar: note=${JSON.stringify(text)} expected=${JSON.stringify(NOTE)} box=${JSON.stringify(box)}`,
  );
  ok = text === NOTE && !!box && box.width > 0;
  await toolbar.first().screenshot({ path: `${shots}/batch25-b4-toolbar-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
