// R20-8c on-screen check: text typed into a question card survives a re-render and a reload.
// Re-render: another agent is created, which pushes a change through the event stream and makes the
// app render again. Reload: the page is reloaded. Each check is recorded, and the run passes only
// when both survive. The card used is the agent's own pending intro question.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r20-8c-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
const DRAFT = 'my own answer, half typed';
let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  const call = commandCaller(page);
  await call('agent.create', { name: 'Lead' });
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  const card = page.locator('.question-card').filter({ hasText: 'needs you' }).first();
  await card.waitFor({ timeout: 30000 });
  const field = card.locator('input[type="text"]');
  await field.fill(DRAFT);
  say('typed a draft into the question card');

  await call('agent.create', { name: 'Other' });
  await page.waitForTimeout(2500);
  const afterRender = await card
    .locator('input[type="text"]')
    .inputValue()
    .catch(() => '<gone>');
  say(`after re-render: field value "${afterRender}" (${afterRender === DRAFT ? 'kept' : 'lost'})`);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click()
    .catch(() => {});
  const card2 = page.locator('.question-card').filter({ hasText: 'needs you' }).first();
  await card2.waitFor({ timeout: 30000 });
  const afterReload = await card2
    .locator('input[type="text"]')
    .inputValue()
    .catch(() => '<gone>');
  say(`after reload: field value "${afterReload}" (${afterReload === DRAFT ? 'kept' : 'lost'})`);
  await page.screenshot({ path: `${shots}/r20-8c-after-reload.png` });

  ok = afterRender === DRAFT && afterReload === DRAFT;
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r20-8c draft survives' : 'FAIL r20-8c draft survives');
process.exit(ok ? 0 : 1);
