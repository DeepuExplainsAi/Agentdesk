// Batch 25 D1: the diagnostics "Last turn steps" action. The newest turn has no tool calls and an older turn
// does. The panel must name the older turn it shows. Prints the notice count and the step count, and saves
// the panel as a screenshot. Usage: npx tsx scripts/r19-21/batch25-d1-turn-check.mts <1440|390> <tag>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-d1-turn.md';
mkdirSync(shots, { recursive: true });

const fake = await startFakeProvider();
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
const lines: string[] = [];
const say = (l: string) => {
  lines.push(l);
  console.log(l);
};
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  const call = commandCaller(page);
  const saved = await call('provider.save', {
    name: 'Fixture provider',
    baseUrl: `http://127.0.0.1:${fake.port}/v1`,
    enabled: true,
    models: ['fixture-model'],
    apiKey: 'fixture-key',
  });
  await call('agent.create', {
    name: 'Lead',
    provider: saved.body?.id as string,
    model: 'fixture-model',
  });
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  const box = page.getByRole('textbox', { name: 'Message Lead' });
  await box.waitFor({ timeout: 20000 });
  // Older turn: a tool call, then the answer.
  await box.fill('schedule one');
  await box.press('Enter');
  // The schedule tool asks first: allow it once in the Lead's pending card, then Done.
  const card = page
    .locator('.question-card')
    .filter({ hasText: 'Lead needs you' })
    .filter({ hasText: 'schedule_task' })
    .last();
  await card.waitFor({ timeout: 60000 });
  await card.getByText('Allow once', { exact: false }).click();
  await card.getByRole('button', { name: 'Done' }).click();
  await page.getByText('Result received.', { exact: false }).first().waitFor({ timeout: 60000 });
  // Newer turn: no tool call.
  await box.fill('say hello plainly');
  await box.press('Enter');
  await page
    .getByText('Reply to: say hello plainly', { exact: false })
    .first()
    .waitFor({ timeout: 60000 });
  await page.waitForTimeout(800);

  await page
    .getByRole('button', { name: 'Settings', exact: true })
    .first()
    .click({ timeout: 4000 });
  await page.waitForTimeout(500);
  await page
    .getByRole('button', { name: 'Last turn steps', exact: true })
    .first()
    .click({ timeout: 4000 });
  await page.waitForTimeout(700);

  const panel = page.locator('[data-testid="diagnostics-panel"]');
  const notice = (await panel.locator('[role="status"]').allInnerTexts()).map((t) => t.trim());
  const steps = await panel.locator('.turn-steps li').allInnerTexts();
  const stepTool = steps.length ? steps[0].split(/\s+/)[0] : '(none)';
  say(`viewport: ${width}`);
  say(`older-turn notice: ${notice.length}`);
  say(`notice text: ${notice[0] ?? '(none)'}`);
  say(`steps shown: ${steps.length}, first tool: ${stepTool}`);
  await panel.scrollIntoViewIfNeeded();
  await panel.screenshot({ path: `${shots}/batch25-d1-${width}-${tag}.png` });
  ok = steps.length > 0 && stepTool === 'schedule_task' && notice.length === 1;
  say(`result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say('error: ' + (error as Error).message);
  say('provider saw: ' + (fake.log.join(' -> ') || '(nothing)'));
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, lines.join('\n') + '\n', { flag: 'a' });
}
process.exit(ok ? 0 : 1);
