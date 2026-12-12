// Batch 24m A2: the last user message can be edited and resent. The old turn is marked replaced,
// the edit is the new turn, the thread is not duplicated, and the result survives an API restart.
// Runs at 1440x900 and 390x844 on the seeded path, one stack per device.
// Usage: npx tsx scripts/r19-21/batch24m-edit-check.mts <tag>
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startRestartableStack, commandCaller } from './harness.mts';

const tag = process.argv[2] || 'run';
const ORIGINAL = 'Original question for the edit check';
const EDITED = 'Edited question for the edit check';

async function openThread(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: new RegExp('^Lead\\b') }).first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Seeded thread' }).first().click().catch(() => {});
  await page.waitForTimeout(800);
}

async function snapshotCounts(page: Page) {
  return {
    original: await page.locator('.message.user .message-bubble', { hasText: ORIGINAL }).count(),
    edited: await page.locator('.message.user .message-bubble', { hasText: EDITED }).count(),
    replacedLabel: await page.locator('.message-bubble', { hasText: 'Replaced by an edit' }).count(),
    demoReplies: await page.locator('.demo-label').count(),
    editButtons: await page.getByRole('button', { name: 'Edit', exact: true }).count(),
    threadTabs: await page.getByRole('button', { name: 'Seeded thread' }).count(),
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
  const stack = await startRestartableStack({ AGENTDESK_DEMO_DELAY_MS: '10' });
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
    const agent = await call('agent.create', { name: 'Lead' });
    const thread = await call('thread.create', { agentId: agent.body.id, name: 'Seeded thread' });
    const sent = await call('message.send', {
      agentId: agent.body.id,
      conversationId: thread.body.id,
      clientMessageId: randomUUID(),
      text: ORIGINAL,
    });
    if (sent.status >= 400) throw new Error('message.send failed: ' + JSON.stringify(sent).slice(0, 200));
    await openThread(page);
    await page.getByText(ORIGINAL).first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(1500);
    const before = await snapshotCounts(page);
    report(`a2-${label}-before`, before.original === 1 && before.edited === 0 && before.editButtons === 1 && before.demoReplies >= 1, JSON.stringify(before));

    await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
    const editor = page.locator('.turn-edit textarea');
    await editor.fill(EDITED);
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-a2-${label}-editing-${tag}.png` });
    await page.getByRole('button', { name: 'Save and resend', exact: true }).click();
    await page.getByText(EDITED).first().waitFor({ timeout: 30000 });
    await page.waitForTimeout(2000);
    const afterEdit = await snapshotCounts(page);
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-a2-${label}-edited-${tag}.png` });
    report(`a2-${label}-edit`, afterEdit.original === 1 && afterEdit.edited === 1 && afterEdit.replacedLabel === 1 && afterEdit.threadTabs === 1 && afterEdit.editButtons === 1 && afterEdit.demoReplies >= 2, JSON.stringify(afterEdit));

    await stack.restartApi();
    await openThread(page);
    await page.getByText(EDITED).first().waitFor({ timeout: 30000 });
    const afterRestart = await snapshotCounts(page);
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-a2-${label}-restart-${tag}.png` });
    report(`a2-${label}-restart`, afterRestart.original === 1 && afterRestart.edited === 1 && afterRestart.replacedLabel === 1 && afterRestart.threadTabs === 1, JSON.stringify(afterRestart));
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
console.log(failures ? `FAIL batch24m A2: ${failures}` : 'PASS batch24m A2');
process.exitCode = failures ? 1 : 0;
