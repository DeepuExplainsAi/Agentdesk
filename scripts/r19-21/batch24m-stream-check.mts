// Batch 24m B: a turn that stops mid-answer keeps the partial answer with one plain line and one
// Resume action. Resume continues the same turn and does not repeat text already shown.
// The answer text is counted before and after Resume. Runs at 1440x900 and 390x844, one stack per device.
// Usage: npx tsx scripts/r19-21/batch24m-stream-check.mts <tag>
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startRestartableStack, commandCaller } from './harness.mts';

const tag = process.argv[2] || 'run';
const PROMPT = '[[demo-stop-after:40]] Explain the stream break in one short paragraph.';
const STOP_AT = 40;

async function openThread(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: new RegExp('^Lead\\b') }).first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Seeded thread' }).first().click().catch(() => {});
  await page.waitForTimeout(800);
}

async function answerText(page: Page) {
  return page.locator('.message.assistant .message-text').last().evaluate((el) => el.textContent || '');
}

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, ok: boolean, detail: string) => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
const runs = [
  ['1440', { width: 1440, height: 900 }],
  ['390', { width: 390, height: 844 }],
] as const;
for (const [label, viewport] of runs) {
  const stack = await startRestartableStack({ AGENTDESK_TEST_HOOKS: '1', AGENTDESK_DEMO_DELAY_MS: '10' });
  try {
    const context = await browser.newContext({ viewport, extraHTTPHeaders: { Origin: stack.webUrl } });
    const page = await context.newPage();
    page.on('dialog', (d) => void d.accept());
    await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').waitFor({ timeout: 90000 });
    await page.getByLabel('Email').fill('owner@example.test');
    await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
    await page.getByRole('button', { name: 'Create owner' }).click();
    await page.waitForFunction(() => !document.body.innerText.includes('Create owner account'), null, { timeout: 60000 });
    const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
    await welcome.waitFor({ timeout: 15000 }).then(() => welcome.click(), () => {});
    const call = commandCaller(page);
    const agent = await call('agent.create', { name: 'Lead', provider: 'demo', model: 'demo-v1' });
    const thread = await call('thread.create', { agentId: agent.body.id, name: 'Seeded thread' });
    const sent = await call('message.send', {
      agentId: agent.body.id,
      conversationId: thread.body.id,
      clientMessageId: randomUUID(),
      text: PROMPT,
    });
    if (sent.status >= 400) throw new Error('message.send failed: ' + JSON.stringify(sent).slice(0, 200));
    await openThread(page);
    await page.getByText('Response stopped').first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(800);
    const before = await answerText(page);
    const beforeState = {
      answerChars: before.length,
      stoppedLines: await page.getByText('Response stopped', { exact: true }).count(),
      resumeButtons: await page.getByRole('button', { name: 'Resume response', exact: true }).count(),
      retryButtons: await page.getByRole('button', { name: 'Retry failed turn', exact: true }).count(),
    };
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-b-${label}-stopped-${tag}.png` });
    report(`b-${label}-stopped`, beforeState.answerChars === STOP_AT && beforeState.stoppedLines === 1 && beforeState.resumeButtons === 1 && beforeState.retryButtons === 0, JSON.stringify(beforeState));

    await page.getByRole('button', { name: 'Resume response', exact: true }).click();
    await page.waitForFunction(
      (n: number) => (document.querySelector('.message.assistant:last-of-type .message-text, .message.assistant .message-text') as HTMLElement | null)?.textContent?.length! > n,
      STOP_AT,
      { timeout: 30000 },
    ).catch(() => {});
    await page.waitForTimeout(2500);
    const after = await answerText(page);
    const afterState = {
      answerChars: after.length,
      stoppedLines: await page.getByText('Response stopped', { exact: true }).count(),
      resumeButtons: await page.getByRole('button', { name: 'Resume response', exact: true }).count(),
      shownTwice: after.split(before).length - 1,
      prefixKept: after.startsWith(before),
    };
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-b-${label}-resumed-${tag}.png` });
    report(`b-${label}-resume`, afterState.prefixKept && afterState.shownTwice === 1 && afterState.answerChars > STOP_AT && afterState.stoppedLines === 0 && afterState.resumeButtons === 0, `before=${before.length} ${JSON.stringify(afterState)}`);
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
console.log(failures ? `FAIL batch24m B: ${failures}` : 'PASS batch24m B');
process.exitCode = failures ? 1 : 0;
