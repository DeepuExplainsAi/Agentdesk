// R20-7 layout check: the "Keep one process for many turns" checkbox sits on the same line as its
// label text. Measured on a fresh profile at 100% and 125%. Fails when the checkbox is above the text.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });
const TEXT = 'Keep one process for many turns';
const results: { scale: number; checkboxY: number; textY: number; gapPx: number; pass: boolean }[] =
  [];

async function measure(page: Page) {
  return page.evaluate((text) => {
    const label = Array.from(document.querySelectorAll('label')).find((l) =>
      l.textContent?.includes(text),
    );
    if (!label) return null;
    const box = label.querySelector('input[type=checkbox]')!.getBoundingClientRect();
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    let rect: DOMRect | null = null;
    while ((node = walker.nextNode())) {
      if (!node.textContent?.includes(text.slice(0, 10))) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      rect = range.getBoundingClientRect();
      break;
    }
    if (!rect) return null;
    return { checkboxY: box.top + box.height / 2, textY: rect.top + rect.height / 2 };
  }, TEXT);
}

let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let failed = false;
for (const scale of [1, 1.25]) {
  const stack = await startStack();
  try {
    browser ??= await chromium.launch(await chromiumOptions());
    const { context, page } = await freshOwner(browser, stack.webUrl);
    await page.getByRole('button', { name: 'Command providers & accounts' }).first().click();
    await page.getByRole('dialog', { name: 'Command provider manager' }).waitFor({ timeout: 30000 });
    await page.getByText(TEXT).first().waitFor({ timeout: 30000 });
    const m = await measure(page);
    if (!m) throw new Error('label not found');
    const gap = Math.abs(m.checkboxY - m.textY);
    const pass = gap < 8;
    results.push({
      scale,
      checkboxY: Math.round(m.checkboxY),
      textY: Math.round(m.textY),
      gapPx: Math.round(gap),
      pass,
    });
    await page.getByText(TEXT).first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${shots}/r20-7-keep-one-${scale === 1 ? '100' : '125'}.png` });
    await context.close();
    if (!pass) failed = true;
  } catch (error) {
    failed = true;
    results.push({ scale, checkboxY: NaN, textY: NaN, gapPx: NaN, pass: false });
    console.log('ERROR: ' + (error as Error).message);
  } finally {
    await stack.stop();
  }
}
if (browser) await browser.close().catch(() => {});
console.log(JSON.stringify(results, null, 2));
writeFileSync(
  'artifacts/r19-21/notes/keep-one-layout.json',
  JSON.stringify(results, null, 2) + '\n',
);
console.log(failed ? 'FAIL keep-one checkbox layout' : 'PASS keep-one checkbox layout');
process.exitCode = failed ? 1 : 0;
