// Batch 25 D2: the turn notice comes from the latest failed turn. An older rate-limited turn is followed by a
// plain server error; the notice must say the last turn could not finish, not the old rate limit.
// Usage: npx tsx scripts/r19-21/batch25-d2-notice-check.mts <1440|390> <tag>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-d2-notice.md';
mkdirSync(shots, { recursive: true });
const GENERIC = 'The last turn could not finish';
const RATE = 'rate limit reached';

const fake = await startFakeProvider();
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
const lines: string[] = [];
const say = (l: string) => {
  lines.push(l);
  console.log(l);
};
const noticeText = (page: any) =>
  page
    .locator('.notice.error')
    .first()
    .innerText()
    .then((t: string) => t.trim())
    .catch(() => '');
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
  // Older turn: rate limited.
  await box.fill('please ratelimit this');
  await box.press('Enter');
  for (
    let i = 0;
    i < 60 &&
    !(await noticeText(page)).includes(RATE) &&
    !(await noticeText(page)).includes('rate');
    i++
  )
    await page.waitForTimeout(500);
  say(`after rate-limited turn, notice: ${await noticeText(page)}`);
  // Latest turn: a plain server error.
  await box.fill('boom now');
  await box.press('Enter');
  for (let i = 0; i < 60 && !(await noticeText(page)).includes(GENERIC); i++)
    await page.waitForTimeout(500);
  await page.waitForTimeout(800);
  const shown = await noticeText(page);
  say(`viewport: ${width}`);
  say(`notice after the latest failure: ${shown || '(none)'}`);
  say(`provider saw: ${fake.log.join(' -> ')}`);
  await page.screenshot({ path: `${shots}/batch25-d2-${width}-${tag}.png` });
  ok = shown.includes(GENERIC) && !/rate limit/i.test(shown);
  say(`result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say('error: ' + (error as Error).message);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  fake.close();
  writeFileSync(notes, lines.join('\n') + '\n', { flag: 'a' });
}
process.exit(ok ? 0 : 1);
