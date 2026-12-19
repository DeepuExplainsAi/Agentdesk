// R20-8g on-screen check: a provider rate limit (HTTP 429) shows as the turn's status on screen.
// A fake provider answers the owner's message with 429. The check waits for the turn status and
// requires the rate-limit sentence to be visible on the chat screen, not only in the logs.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r20-8g-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
// The exact bubble sentence for a named provider's rate limit, read from the English catalog (Batch 25 C2).
const PROVIDER_NAME = 'Fixture provider';
const catalog = JSON.parse(readFileSync('src/locales/en.json', 'utf8')) as Record<string, string>;
const SENTENCE = catalog.limitRateBubble.replace('{provider}', PROVIDER_NAME);
const fake = await startFakeProvider();
let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  const call = commandCaller(page);
  const saved = await call('provider.save', {
    name: PROVIDER_NAME,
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
  await box.fill('please ratelimit this');
  await box.press('Enter');
  await page
    .getByText(SENTENCE, { exact: false })
    .first()
    .waitFor({ timeout: 60000 })
    .catch(() => {});
  await page.waitForTimeout(800);
  const visible = (await page.getByText(SENTENCE, { exact: false }).count()) > 0;
  const bodyText = await page.evaluate(() => document.body.innerText);
  const bareCode = /\berror\b.*rate limited/i.test(bodyText);
  say(`provider saw: ${fake.log.join(' -> ') || '(nothing)'}`);
  say(`rate-limit sentence visible on screen: ${visible ? 'yes' : 'no'}`);
  say(`raw provider text visible: ${bareCode ? 'yes' : 'no'}`);
  await page.screenshot({ path: `${shots}/r20-8g-rate-limit-status.png` });
  // The turn-level notice must say what to do for a 429: wait, not check settings.
  const notice = (
    await page
      .locator('.notice.error')
      .first()
      .innerText()
      .catch(() => '')
  ).trim();
  const waits = /wait a minute/i.test(notice) && !/provider settings/i.test(notice);
  say(`turn notice: ${notice || '(none)'}`);
  say(`notice says to wait: ${waits ? 'yes' : 'no'}`);
  ok = visible && !bareCode && waits;
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r20-8g rate limit on screen' : 'FAIL r20-8g rate limit on screen');
process.exit(ok ? 0 : 1);
