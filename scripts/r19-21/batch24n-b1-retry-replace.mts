// Batch 24n B1: on the seeded path, a turn whose first attempt fails (the dev-only fail-once hook)
// shows one error line and one Retry. Retry replaces that failed answer in place: the error line and
// the Retry button go, and one answer takes their place. Runs at 1440x900 and 390x844, one stack per
// device, with AGENTDESK_TEST_HOOKS=1 for the hook.
// Usage: npx tsx scripts/r19-21/batch24n-b1-retry-replace.mts <tag>
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startRestartableStack, commandCaller } from './harness.mts';

const tag = process.argv[2] || 'run';
const PROMPT = 'Summarise the retry plan in two sentences.';
// The demo's reply always contains this phrase once; the prompt echo does not.
const ANSWER_START = 'an example plan for';
const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
const ERROR_LINE: string = en.maeeb3d7e9216;
const RETRY: string = en.mdaadf19bf3f5;

const count = (text: string, needle: string) => text.split(needle).length - 1;

async function openThread(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(800);
  await page
    .getByRole('button', { name: 'Seeded thread' })
    .first()
    .click()
    .catch(() => {});
  await page.waitForTimeout(800);
}

async function measure(page: Page) {
  const text = await page.evaluate(() => document.body.innerText);
  return {
    errorLines: count(text, ERROR_LINE),
    retryButtons: await page.getByRole('button', { name: RETRY, exact: true }).count(),
    answers: count(text, ANSWER_START),
  };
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
  // One stack per device: a second owner cannot be created on the same stack.
  const stack = await startRestartableStack({
    AGENTDESK_TEST_HOOKS: '1',
    AGENTDESK_DEMO_DELAY_MS: '10',
  });
  try {
    const context = await browser.newContext({
      viewport,
      extraHTTPHeaders: { Origin: stack.webUrl },
    });
    const page = await context.newPage();
    page.on('dialog', (d) => void d.accept());
    await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
    await page.getByLabel('Email').waitFor({ timeout: 90000 });
    await page.getByLabel('Email').fill('owner@example.test');
    await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
    await page.getByRole('button', { name: 'Create owner' }).click();
    await page.waitForFunction(
      () => !document.body.innerText.includes('Create owner account'),
      null,
      {
        timeout: 60000,
      },
    );
    const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
    await welcome.waitFor({ timeout: 15000 }).then(
      () => welcome.click(),
      () => {},
    );
    const call = commandCaller(page);
    const agent = await call('agent.create', { name: 'Lead' });
    const thread = await call('thread.create', { agentId: agent.body.id, name: 'Seeded thread' });
    const sent = await call('message.send', {
      agentId: agent.body.id,
      conversationId: thread.body.id,
      clientMessageId: randomUUID(),
      text: `[[demo-fail-once]] ${PROMPT}`,
    });
    if (sent.status >= 400)
      throw new Error('message.send failed: ' + JSON.stringify(sent).slice(0, 200));
    await openThread(page);
    await page
      .getByRole('button', { name: RETRY, exact: true })
      .first()
      .waitFor({ timeout: 30000 });
    const before = await measure(page);
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch24n-b1-${label}-before-${tag}.png`,
    });
    report(
      `b1-${label}-before`,
      before.errorLines === 1 && before.retryButtons === 1 && before.answers === 0,
      JSON.stringify(before),
    );

    await page.getByRole('button', { name: RETRY, exact: true }).first().click();
    await page
      .getByRole('button', { name: RETRY, exact: true })
      .first()
      .waitFor({ state: 'detached', timeout: 30000 });
    await page.waitForTimeout(800);
    const after = await measure(page);
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch24n-b1-${label}-after-${tag}.png`,
    });
    report(
      `b1-${label}-after`,
      after.errorLines === 0 && after.retryButtons === 0 && after.answers === 1,
      JSON.stringify(after),
    );
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
console.log(failures ? `FAIL batch24n B1: ${failures}` : 'PASS batch24n B1');
process.exitCode = failures ? 1 : 0;
