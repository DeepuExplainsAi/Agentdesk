// R21-12 on-screen check with a real turn: a message makes the model call schedule_task, the owner
// allows it once, then the one-turn view must list that step (tool name and outcome) with no
// prompt text or values on screen. Screenshot is looked at by eye before a pass is claimed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r21-12-turn-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
const PROMPT = 'schedule one';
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
  const card = page
    .locator('.question-card')
    .filter({ hasText: 'Lead needs you' })
    .filter({ hasText: 'schedule_task' })
    .last();
  await card.waitFor({ timeout: 60000 });
  await card.getByText('Allow once', { exact: false }).click();
  await card.getByRole('button', { name: 'Done' }).click();
  // Wait for the model's reply after the tool result, so the turn is finished.
  await page.getByText('Result received.', { exact: false }).first().waitFor({ timeout: 60000 });
  say(`provider saw ${fake.log.join(' -> ')}`);
  await page.waitForTimeout(800);

  await openSettings(page);
  const panel = page.getByTestId('diagnostics-panel');
  await panel.waitFor({ timeout: 20000 });
  await panel.getByRole('button', { name: 'Last turn steps' }).click();
  const steps = panel.locator('.turn-steps li');
  await steps.first().waitFor({ timeout: 20000 });
  const count = await steps.count();
  const texts = await steps.allInnerTexts();
  const panelText = await panel.innerText();
  say(`steps listed: ${count}`);
  for (const t of texts) say(`  step: ${t.split('\n').join(' | ').slice(0, 200)}`);
  const hasTool = texts.some((t) => t.includes('schedule_task'));
  const leaksPrompt = panelText.includes(PROMPT) || panelText.includes('0 9 * * 1-5');
  say(
    `names schedule_task: ${hasTool ? 'yes' : 'no'}; prompt or cron value on screen: ${leaksPrompt ? 'yes' : 'no'}`,
  );
  await panel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shots}/r21-12-one-turn-real.png` });
  ok = count >= 1 && hasTool && !leaksPrompt;
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(
  ok ? 'PASS r21-12 one-turn view with a real turn' : 'FAIL r21-12 one-turn view with a real turn',
);
process.exit(ok ? 0 : 1);
