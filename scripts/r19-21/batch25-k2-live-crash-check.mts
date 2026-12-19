// Batch 25 K2: the API is killed (SIGKILL) while a live provider answer streams. After the restart the
// partial answer is kept, the turn shows as interrupted with one Continue action, and Continue finishes
// the same answer once: the provider gets the partial plus a continue instruction, and no text repeats.
// Usage: npx tsx scripts/r19-21/batch25-k2-live-crash-check.mts <tag>
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startRestartableStack, commandCaller } from './harness.mts';
import { freePort } from './ready.mts';

const tag = process.argv[2] || 'run';
const PROMPT = 'Explain the batch25 live crash check in plain sentences.';
const FULL =
  'The live crash check has four steps. First, the partial answer is kept in the store when the app is killed. ' +
  'Second, the reopened thread shows the turn as interrupted with one Continue action. Third, Continue asks the provider ' +
  'for the rest only. Fourth, the final text is compared with the part shown before the kill. ' +
  'The answer ends here, and nothing is shown twice.';
const CHUNK = 40;
const DELAY_MS = 500;

// Slow streaming fake: the first answer is still streaming when the API is killed. A continue request gets the rest.
const continueRequests: { partialChars: number; continueInstruction: boolean }[] = [];
const port = await freePort();
const fake = createServer(async (req, res) => {
  let body = '';
  for await (const c of req) body += c;
  const data = JSON.parse(body || '{}');
  const messages: any[] = data.messages || [];
  const last = messages[messages.length - 1];
  const lastUserText = String(
    [...messages].reverse().find((m) => m.role === 'user')?.content ?? '',
  );
  const isContinue =
    last?.role === 'user' && /^Continue your previous answer/.test(String(last.content));
  if (!isContinue && !/batch25 live crash check/.test(lastUserText)) {
    res.writeHead(404).end();
    return;
  }
  const partial = isContinue
    ? String([...messages].reverse().find((m) => m.role === 'assistant')?.content ?? '')
    : '';
  if (isContinue)
    continueRequests.push({ partialChars: partial.length, continueInstruction: true });
  const text = isContinue ? FULL.slice(partial.length) : FULL;
  res.setHeader('Content-Type', 'text/event-stream');
  for (let i = 0; i < text.length; i += CHUNK) {
    if (res.destroyed) return;
    res.write(
      'data: ' +
        JSON.stringify({ choices: [{ delta: { content: text.slice(i, i + CHUNK) } }] }) +
        '\n\n',
    );
    await new Promise((r) => setTimeout(r, DELAY_MS));
  }
  if (!res.destroyed) res.end('data: [DONE]\n\n');
});
await new Promise<void>((r) => fake.listen(port, '127.0.0.1', r));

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
const shownText = (page: Page) =>
  page
    .locator('.message.assistant .message-text')
    .last()
    .evaluate((el) => (el as HTMLElement).innerText || '')
    .catch(() => '');
const occurrences = (s: string, needle: string) => s.split(needle).length - 1;

for (const [label, viewport] of runs) {
  continueRequests.length = 0;
  const stack = await startRestartableStack({});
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
      { timeout: 60000 },
    );
    const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
    await welcome.waitFor({ timeout: 15000 }).then(
      () => welcome.click(),
      () => {},
    );
    const call = commandCaller(page);
    const provider = await call('provider.save', {
      name: 'Live fixture',
      baseUrl: `http://127.0.0.1:${port}/v1`,
      models: ['fixture'],
    });
    const agent = await call('agent.create', {
      name: 'Lead',
      provider: provider.body.id,
      model: 'fixture',
    });
    const thread = await call('thread.create', { agentId: agent.body.id, name: 'Crash thread' });
    const sent = await call('message.send', {
      agentId: agent.body.id,
      conversationId: thread.body.id,
      clientMessageId: randomUUID(),
      text: PROMPT,
    });
    if (sent.status >= 400)
      throw new Error('message.send failed: ' + JSON.stringify(sent).slice(0, 200));
    const deliveryId = sent.body.id as string;
    // Kill the API while the answer streams (at least 60 characters shown, not finished).
    let shownBeforeKill = '';
    for (let i = 0; i < 400; i++) {
      const snap = await call('workspace.snapshot', {});
      const live = ((snap.body?.messages || []) as any[]).find(
        (m) =>
          m.deliveryId === deliveryId &&
          m.role === 'assistant' &&
          m.status === 'streaming' &&
          (m.text || '').length >= 60,
      );
      if (live) {
        shownBeforeKill = live.text;
        break;
      }
      await new Promise((r) => setTimeout(r, 25));
    }
    if (!shownBeforeKill) throw new Error('the live answer never reached 60 streamed characters');
    await stack.restartApi();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page
      .getByRole('button', { name: new RegExp('^Lead\\b') })
      .first()
      .click()
      .catch(() => {});
    await page
      .getByRole('button', { name: 'Crash thread' })
      .first()
      .click()
      .catch(() => {});
    const continueButton = page.getByRole('button', { name: 'Continue', exact: true });
    await continueButton
      .first()
      .waitFor({ timeout: 30000 })
      .catch(() => {});
    await page.waitForTimeout(2000);
    const snapAfter = await call('workspace.snapshot', {});
    const reply = ((snapAfter.body?.messages || []) as any[]).find(
      (m) => m.deliveryId === deliveryId && m.role === 'assistant',
    );
    const delivery = ((snapAfter.body?.deliveries || []) as any[]).find((d) => d.id === deliveryId);
    const keptText: string = reply?.text ?? '';
    const visibleBefore = await shownText(page);
    const before = {
      interrupted: await page.getByText('Interrupted by a restart', { exact: true }).count(),
      continue: await continueButton.count(),
      retry: await page.getByRole('button', { name: 'Retry failed turn', exact: true }).count(),
      userBubbles: await page.locator('.message.user .message-bubble', { hasText: PROMPT }).count(),
    };
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch25-k2-${label}-reopened-${tag}.png`,
    });
    report(
      `k2-${label}-reopen`,
      delivery?.status === 'stopped' &&
        delivery?.resumable === true &&
        keptText.length > 0 &&
        FULL.startsWith(keptText) &&
        visibleBefore.includes(keptText.slice(0, 30)) &&
        before.interrupted === 1 &&
        before.continue === 1 &&
        before.retry === 0 &&
        before.userBubbles === 1,
      `delivery=${delivery?.status} resumable=${delivery?.resumable} keptChars=${keptText.length} interrupted=${before.interrupted} continue=${before.continue} retry=${before.retry} userBubbles=${before.userBubbles}`,
    );

    await continueButton.first().click();
    for (let i = 0; i < 600; i++) {
      const snap = await call('workspace.snapshot', {});
      const d = ((snap.body?.deliveries || []) as any[]).find((x) => x.id === deliveryId);
      if (d?.status === 'complete') break;
      await new Promise((r) => setTimeout(r, 50));
    }
    await page.waitForTimeout(800);
    const snapDone = await call('workspace.snapshot', {});
    const done = ((snapDone.body?.messages || []) as any[]).find(
      (m) => m.deliveryId === deliveryId && m.role === 'assistant',
    );
    const visible = await shownText(page);
    report(
      `k2-${label}-continue-once`,
      done?.text === FULL &&
        occurrences(visible, 'The live crash check has') === 1 &&
        occurrences(visible, 'nothing is shown twice.') === 1 &&
        continueRequests.length === 1 &&
        continueRequests[0].partialChars === keptText.length &&
        (await continueButton.count()) === 0,
      `stored=${done?.text?.length}/${FULL.length} visibleCopies=${occurrences(visible, 'The live crash check has')} continueRequests=${continueRequests.length} partialChars=${continueRequests[0]?.partialChars ?? -1} keptChars=${keptText.length}`,
    );
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch25-k2-${label}-continued-${tag}.png`,
    });
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
fake.close();
console.log(failures ? `FAIL batch25 K2: ${failures}` : 'PASS batch25 K2');
process.exitCode = failures ? 1 : 0;
