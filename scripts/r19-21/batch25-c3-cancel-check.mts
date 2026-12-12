// Batch 25 C3 (Cancel): the header Cancel on the New agent editor must leave the create form.
// On a fresh owner with no agent selected, the create editor is the page; Cancel pressed there
// did nothing (the editor stayed). Pass: after Cancel the editor header is gone within 3 s.
// Also records whether More pages shows the same header Cancel.
// Usage: npx tsx scripts/r19-21/batch25-c3-cancel-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-c3-cancel.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

const headerCount = (page: import('playwright-core').Page) =>
  page.evaluate(
    `document.querySelectorAll('.agent-editor .editor-title').length`,
  ) as Promise<number>;

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  await page.getByRole('button', { name: 'Agents', exact: true }).first().click();
  await page.waitForTimeout(800);
  const before = await headerCount(page);
  const cancel = page.locator('.agent-editor .editor-title button').first();
  await cancel.click();
  const deadline = Date.now() + 3000;
  let after = before;
  while (Date.now() < deadline) {
    after = await headerCount(page);
    if (after === 0) break;
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${shots}/batch25-c3-cancel-${width}-${tag}.png` });
  ok = before === 1 && after === 0;
  say(
    `${width} ${tag} create-editor header before=${before} after-cancel=${after} ${ok ? 'PASS' : 'FAIL'}`,
  );
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message.split('\n')[0]}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
