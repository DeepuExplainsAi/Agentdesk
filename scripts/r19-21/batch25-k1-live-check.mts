// Batch 25 K1: a live provider stream drops after part of an answer. The partial stays on screen as a
// stopped turn with one resume action. Resume continues the same answer: the provider gets the partial
// as the assistant turn plus a continue instruction, and the final text shows no repeated part.
// Uses a streaming fake OpenAI-compatible provider on 127.0.0.1 (local providers are opted in for the API).
// Usage: npx tsx scripts/r19-21/batch25-k1-live-check.mts <tag>
import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, commandCaller } from './harness.mts';
import { freePort } from './ready.mts';

const tag = process.argv[2] || 'run';
const PROMPT = 'Explain the batch25 live continuation check in plain sentences.';
const FULL =
  'The live continuation check has four steps. First, the saved answer is read back from the store. ' +
  'Second, the stopped state is shown with one resume action. Third, the resume continues from the last shown word. ' +
  'Fourth, the final text is compared with what was shown before. The answer ends here, and nothing is shown twice.';
const CHUNK = 40;
const CUT_AFTER_CHUNKS = 3;

// Streaming fake provider. First answer breaks after CUT_AFTER_CHUNKS chunks. A continue request gets the rest.
const requests: { kind: string; partialChars: number; continueInstruction: boolean }[] = [];
let broke = false;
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
  const partial = isContinue
    ? String([...messages].reverse().find((m) => m.role === 'assistant')?.content ?? '')
    : '';
  if (!isContinue && !/batch25 live continuation/.test(lastUserText)) {
    res.writeHead(404).end();
    return;
  }
  const text = isContinue ? FULL.slice(partial.length) : FULL;
  requests.push({
    kind: isContinue ? 'continue' : 'first',
    partialChars: partial.length,
    continueInstruction: isContinue,
  });
  res.setHeader('Content-Type', 'text/event-stream');
  const pieces: string[] = [];
  for (let i = 0; i < text.length; i += CHUNK) pieces.push(text.slice(i, i + CHUNK));
  const breakHere = !isContinue && !broke;
  for (let i = 0; i < pieces.length; i++) {
    if (breakHere && i === CUT_AFTER_CHUNKS) {
      broke = true;
      res.destroy();
      return;
    }
    res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: pieces[i] } }] }) + '\n\n');
    await new Promise((r) => setTimeout(r, 120));
  }
  res.end('data: [DONE]\n\n');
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

for (const [label, viewport] of runs) {
  broke = false;
  requests.length = 0;
  const stack = await startStack({});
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
    const thread = await call('thread.create', { agentId: agent.body.id, name: 'Live thread' });
    const sent = await call('message.send', {
      agentId: agent.body.id,
      conversationId: thread.body.id,
      clientMessageId: randomUUID(),
      text: PROMPT,
    });
    if (sent.status >= 400)
      throw new Error('message.send failed: ' + JSON.stringify(sent).slice(0, 200));
    const deliveryId = sent.body.id as string;
    const replyState = async () => {
      const snap = await call('workspace.snapshot', {});
      const reply = ((snap.body?.messages || []) as any[]).find(
        (m) => m.deliveryId === deliveryId && m.role === 'assistant',
      );
      const delivery = ((snap.body?.deliveries || []) as any[]).find((d) => d.id === deliveryId);
      return {
        text: reply?.text ?? '',
        status: reply?.status,
        deliveryStatus: delivery?.status,
        resumable: !!delivery?.resumable,
      };
    };
    for (let i = 0; i < 400; i++) {
      const s = await replyState();
      if (s.deliveryStatus === 'stopped') break;
      await new Promise((r) => setTimeout(r, 50));
    }
    const stopped = await replyState();
    report(
      `k1-${label}-stopped-state`,
      stopped.deliveryStatus === 'stopped' &&
        stopped.resumable &&
        stopped.text.length > 0 &&
        FULL.startsWith(stopped.text),
      `delivery=${stopped.deliveryStatus} resumable=${stopped.resumable} shownChars=${stopped.text.length}`,
    );

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page
      .getByRole('button', { name: new RegExp('^Lead\\b') })
      .first()
      .click()
      .catch(() => {});
    await page
      .getByRole('button', { name: 'Live thread' })
      .first()
      .click()
      .catch(() => {});
    const resumeButton = page.getByRole('button', { name: 'Resume response', exact: true });
    await resumeButton
      .first()
      .waitFor({ timeout: 30000 })
      .catch(() => {});
    await page.waitForTimeout(2500);
    const measure = await page
      .locator('.message.assistant .message-text')
      .last()
      .evaluate((el) => {
        const r = (el as HTMLElement).getBoundingClientRect();
        const cs = getComputedStyle(el as HTMLElement);
        const bubble = (el as HTMLElement).closest(
          '.message-bubble, .message',
        ) as HTMLElement | null;
        return {
          width: Math.round(r.width),
          scrollWidth: (el as HTMLElement).scrollWidth,
          clientWidth: (el as HTMLElement).clientWidth,
          height: Math.round(r.height),
          whiteSpace: cs.whiteSpace,
          overflow: cs.overflow,
          bubbleOverflow: bubble ? getComputedStyle(bubble).overflow : 'n/a',
        };
      })
      .catch(() => null);
    console.log('MEASURE', label, JSON.stringify(measure));
    const before = {
      resume: await resumeButton.count(),
      retry: await page.getByRole('button', { name: 'Retry failed turn', exact: true }).count(),
      visible: await shownText(page),
    };
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch25-k1-${label}-stopped-${tag}.png`,
    });
    report(
      `k1-${label}-one-action`,
      before.resume === 1 &&
        before.retry === 0 &&
        stopped.text.length > 0 &&
        before.visible.includes(stopped.text.slice(0, 30)),
      `resumeButtons=${before.resume} retryButtons=${before.retry}`,
    );

    await resumeButton.first().click();
    for (let i = 0; i < 400; i++) {
      const s = await replyState();
      if (s.deliveryStatus === 'complete') break;
      await new Promise((r) => setTimeout(r, 50));
    }
    await page.waitForTimeout(800);
    const done = await replyState();
    const visible = await shownText(page);
    const occurrences = (s: string, needle: string) => s.split(needle).length - 1;
    const tail = 'nothing is shown twice.';
    report(
      `k1-${label}-no-repeat`,
      done.deliveryStatus === 'complete' &&
        done.text === FULL &&
        occurrences(done.text, 'The live continuation check has') === 1 &&
        occurrences(visible, 'The live continuation check has') === 1 &&
        occurrences(visible, tail) === 1,
      `stored=${done.text.length}/${FULL.length} visibleCopies=${occurrences(visible, 'The live continuation check has')} final=${occurrences(visible, tail)}`,
    );
    const second = requests.find((r) => r.kind === 'continue');
    report(
      `k1-${label}-continue-contract`,
      !!second && second.partialChars === stopped.text.length && second.continueInstruction,
      `continueRequest=${!!second} partialChars=${second?.partialChars ?? -1}`,
    );
    report(
      `k1-${label}-resume-buttons-gone`,
      (await resumeButton.count()) === 0,
      `resumeButtons=${await resumeButton.count()}`,
    );
    await page.screenshot({
      path: `artifacts/r19-21/screens/batch25-k1-${label}-resumed-${tag}.png`,
    });
    await context.close();
  } finally {
    await stack.stop();
  }
}
await browser.close();
fake.close();
console.log(failures ? `FAIL batch25 K1: ${failures}` : 'PASS batch25 K1');
process.exitCode = failures ? 1 : 0;
