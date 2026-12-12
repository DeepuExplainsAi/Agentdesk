// C1 on-screen check: a turn with reasoning. The Thinking section starts collapsed, the owner opens it,
// the page reloads (state kept), the owner collapses it, the page reloads again (still collapsed).
// The answer is readable in every state. Screenshots are looked at by eye before a pass is claimed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';
// @ts-expect-error plain .mjs helper
import { thinkingVerdict } from './thinking-verdict.mjs';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/c1-thinking-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
const PROMPT = 'think about six times seven';
const ANSWER = 'Answer: 42.';
const REASON = 'Working out the units first.';
const fake = await startFakeProvider();
let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  const call = commandCaller(page);
  const saved = await call('provider.save', {
    name: 'Fixture provider',
    baseUrl: `http://127.0.0.1:${fake.port}/v1`,
    enabled: true,
    models: ['fixture-model'],
    apiKey: 'fixture-key',
  });
  const providerId = saved.body?.id as string;
  await call('agent.create', { name: 'Lead', provider: providerId, model: 'fixture-model' });
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  const box = page.getByRole('textbox', { name: 'Message Lead' });
  await box.waitFor({ timeout: 20000 });
  await box.fill(PROMPT);
  await box.press('Enter');
  await page.getByText(ANSWER, { exact: false }).first().waitFor({ timeout: 60000 });
  const section = page.locator('.thinking-section').last();
  await section.waitFor({ timeout: 20000 });
  const openNow = async () => section.evaluate((el) => (el as HTMLDetailsElement).open);
  const answerVisible = async () => page.getByText(ANSWER, { exact: false }).first().isVisible();
  const first = await openNow();
  say(
    `collapsed by default: ${first ? 'no' : 'yes'}; answer visible: ${(await answerVisible()) ? 'yes' : 'no'}`,
  );
  await section.locator('summary').click();
  const reasonVisible = await section.locator('.thinking-text').isVisible();
  const reasonMatches = (await section.locator('.thinking-text').innerText()).includes(REASON);
  say(
    `opened: ${(await openNow()) ? 'yes' : 'no'}; reasoning visible: ${reasonVisible ? 'yes' : 'no'}; reasoning text matches: ${reasonMatches ? 'yes' : 'no'}`,
  );
  await page.screenshot({ path: `${shots}/c1-thinking-open.png` });
  await page.reload();
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  await page.locator('.thinking-section').last().waitFor({ timeout: 20000 });
  const afterOpenReload = await page
    .locator('.thinking-section')
    .last()
    .evaluate((el) => (el as HTMLDetailsElement).open);
  say(
    `after reload, still open: ${afterOpenReload ? 'yes' : 'no'}; answer visible: ${(await answerVisible()) ? 'yes' : 'no'}`,
  );
  await page.locator('.thinking-section').last().locator('summary').click();
  // The toggle event saves the state; wait for the saved value before the reload.
  await page
    .waitForFunction(
      `Object.keys(localStorage).filter((k) => k.startsWith('agentdesk.thinkingOpen.')).every((k) => localStorage.getItem(k) !== '1')`,
      undefined,
      { timeout: 5000 },
    )
    .catch(() => {});
  const savedKeys = (await page.evaluate(
    `Object.keys(localStorage).filter((k) => k.startsWith('agentdesk.thinkingOpen.')).map((k) => k + '=' + localStorage.getItem(k))`,
  )) as string[];
  say(
    'saved thinking state after collapse: ' +
      (savedKeys.length ? savedKeys.join(', ') : 'none (collapsed)'),
  );
  // Collapsed means no saved key says open.
  const savedCollapsed = !savedKeys.some((k) => k.endsWith('=1'));
  await page.reload();
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  await page.locator('.thinking-section').last().waitFor({ timeout: 20000 });
  const afterClosedReload = await page
    .locator('.thinking-section')
    .last()
    .evaluate((el) => (el as HTMLDetailsElement).open);
  say(
    `after collapse and reload, still collapsed: ${afterClosedReload ? 'no' : 'yes'}; answer visible: ${(await answerVisible()) ? 'yes' : 'no'}`,
  );
  await page.screenshot({ path: `${shots}/c1-thinking-collapsed-after-reload.png` });
  // Every recorded check is in the pass condition (Batch 25 D5).
  ok = thinkingVerdict({
    openedFirst: first,
    reasonVisible,
    reasonMatches,
    afterOpenReload,
    afterClosedReload,
    answerVisible: await answerVisible(),
    savedCollapsed,
  });
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS C1 thinking section' : 'FAIL C1 thinking section');
process.exit(ok ? 0 : 1);
