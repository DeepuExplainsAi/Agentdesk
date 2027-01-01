// Batch 24m C: kill the app during a turn, reopen it. The thread opens at the same point, the turn
// shows an interrupted label and one Continue action, and no message or answer text is lost.
// The API process is killed with SIGKILL while the answer is streaming. One stack per device.
// Usage: npx tsx scripts/r19-21/batch24m-crash-check.mts <tag>
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startRestartableStack, commandCaller } from './harness.mts';

const tag = process.argv[2] || 'run';
const PROMPT = 'Make a plan for the crash recovery check, with numbered steps and a short summary.';

async function openThread(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: new RegExp('^Lead\\b') }).first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Seeded thread' }).first().click().catch(() => {});
  await page.waitForTimeout(800);
}
// The stored answer text, raw: the page renders markdown, so prefix checks use the server text.
const storedAnswer = async (call: (c: string, i: unknown) => Promise<any>, deliveryId: string) => {
  const snap = await call('workspace.snapshot', {});
  return ((snap.body?.messages || []) as any[]).find((m) => m.deliveryId === deliveryId && m.role === 'assistant')?.text as string | undefined ?? '';
};
const answerText = (page: Page) =>
  page.locator('.message.assistant .message-text').last().evaluate((el) => el.textContent || '').catch(() => '');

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
  const stack = await startRestartableStack({ AGENTDESK_DEMO_DELAY_MS: '150' });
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
    // Wait on the server until the answer is streaming, then kill the app mid-turn.
    // The page is not used for timing: the first load of a fresh stack can be slower than the turn.
    let streamed = '';
    for (let i = 0; i < 400; i++) {
      const snap = await call('workspace.snapshot', {});
      const live = (snap.body?.messages || []).find(
        (m: any) => m.role === 'assistant' && m.status === 'streaming' && (m.text || '').length >= 60,
      );
      if (live) {
        streamed = live.text;
        break;
      }
      await new Promise((r) => setTimeout(r, 25));
    }
    if (!streamed) throw new Error('the answer never reached 60 streamed characters');
    const shownBeforeKill = streamed;
    const deliveryId = sent.body.id as string;
    await stack.restartApi();
    await openThread(page);
    await page.getByText('Interrupted by a restart').first().waitFor({ timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
    const text1 = await answerText(page);
    const state1 = {
      shownBeforeKillChars: shownBeforeKill.length,
      answerCharsAfterReopen: text1.length,
      prefixKept: (await storedAnswer(call, deliveryId)).startsWith(shownBeforeKill),
      interruptedLabels: await page.getByText('Interrupted by a restart', { exact: true }).count(),
      continueButtons: await page.getByRole('button', { name: 'Continue', exact: true }).count(),
      retryButtons: await page.getByRole('button', { name: 'Retry failed turn', exact: true }).count(),
      userBubbles: await page.locator('.message.user .message-bubble', { hasText: PROMPT }).count(),
    };
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-c-${label}-reopened-${tag}.png` });
    report(`c-${label}-reopen`, state1.prefixKept && state1.answerCharsAfterReopen > 0 && state1.interruptedLabels === 1 && state1.continueButtons === 1 && state1.retryButtons === 0 && state1.userBubbles === 1, JSON.stringify(state1));

    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.waitForTimeout(6000);
    const text2 = await answerText(page);
    const serverAnswer = await storedAnswer(call, deliveryId);
    const state2 = {
      answerChars: serverAnswer.length,
      prefixKept: serverAnswer.startsWith(shownBeforeKill),
      shownTwice: serverAnswer.split(shownBeforeKill).length - 1,
      interruptedLabels: await page.getByText('Interrupted by a restart', { exact: true }).count(),
      continueButtons: await page.getByRole('button', { name: 'Continue', exact: true }).count(),
      userBubbles: await page.locator('.message.user .message-bubble', { hasText: PROMPT }).count(),
    };
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24m-c-${label}-continued-${tag}.png` });
    report(`c-${label}-continue`, state2.prefixKept && state2.shownTwice === 1 && state2.answerChars > shownBeforeKill.length && state2.interruptedLabels === 0 && state2.continueButtons === 0 && state2.userBubbles === 1, JSON.stringify(state2));
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
console.log(failures ? `FAIL batch24m C: ${failures}` : 'PASS batch24m C');
process.exitCode = failures ? 1 : 0;
