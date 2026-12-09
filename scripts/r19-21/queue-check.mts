// R20-8b on-screen check: a message typed while a tool call is running is queued, sent after the
// tool result, and never dropped. The tool call is held open by the schedule_task permission prompt
// (Allow once is clicked after the queued message is typed). Checks: the provider saw the tool result
// before the queued message; the screen shows the replies in that order; the message is in the store.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller, until } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r20-8b-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};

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
  if (!providerId) throw new Error('provider.save did not return an id');
  const made = await call('agent.create', {
    name: 'Lead',
    provider: providerId,
    model: 'fixture-model',
  });
  say(`setup: provider and agent created (${saved.status}, ${made.status})`);

  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  const box = page.getByRole('textbox', { name: 'Message Lead' });
  await box.waitFor({ timeout: 20000 });
  await box.fill('schedule first');
  await box.press('Enter');
  const prompt = page.locator('.question-card').filter({ hasText: 'schedule_task' }).last();
  await prompt.waitFor({ timeout: 60000 });
  say('tool call running: the permission prompt holds it open');

  // Typed while the tool call is still open.
  await box.fill('second question');
  await box.press('Enter');
  await page.getByText('second question').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${shots}/r20-8b-queued-during-tool.png` });
  say('queued message typed during the tool call; screenshot taken');

  await prompt.getByText('Allow once', { exact: false }).click();
  await prompt.getByRole('button', { name: 'Done' }).click();
  await until(
    () =>
      page
        .getByText('Reply to: second question')
        .count()
        .then((n) => n > 0),
    60000,
    'queued reply',
  ).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${shots}/r20-8b-both-replies.png` });

  const order = await page.evaluate(() => {
    const text = document.body.innerText;
    return {
      result: text.indexOf('Result received.'),
      reply: text.indexOf('Reply to: second question'),
      queued: text.indexOf('second question'),
    };
  });
  say(
    `screen order (index in page text): result=${order.result} queuedMessage=${order.queued} reply=${order.reply}`,
  );
  say(`provider saw, in order: ${fake.log.join(' -> ')}`);

  const snap = (await call('workspace.snapshot', {})).body as any;
  const stored = (snap?.messages ?? []).filter(
    (m: any) => m.role === 'user' && m.text === 'second question',
  );
  say(`stored user messages with the queued text: ${stored.length}`);

  const providerOrder =
    fake.log.indexOf('tool-result') !== -1 &&
    fake.log.indexOf('reply:second question') > fake.log.indexOf('tool-result');
  const screenOrder = order.result !== -1 && order.reply !== -1 && order.reply > order.result;
  ok = providerOrder && screenOrder && stored.length === 1;
} catch (error) {
  say(`error: ${(error as Error).message}`);
  const pages = browser?.contexts().flatMap((c) => c.pages()) ?? [];
  await pages[0]?.screenshot({ path: `${shots}/r20-8b-failure.png` }).catch(() => {});
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r20-8b on-screen' : 'FAIL r20-8b on-screen');
process.exit(ok ? 0 : 1);
