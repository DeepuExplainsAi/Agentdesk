// R20-8e on-screen check: a long chat opens at its newest message. A chat with 40 exchanges is
// built through the real message command. Its scroll container is found from the message element
// (nearest scrollable ancestor). The check is recorded at the first frame the chat is shown and again
// one second later; it passes only when both times the chat is scrolled to its bottom.
import { mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';

const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/r20-8e-onscreen.md';
mkdirSync(shots, { recursive: true });
const log: string[] = [];
const say = (line: string) => {
  log.push(line);
  console.log(line);
};
const EXCHANGES = 40;
const LAST = `Long message ${EXCHANGES} with enough words to take real height on the screen.`;
let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  const call = commandCaller(page);
  // Pinned to the offline demo provider: an inherited provider with a saved key must never get these messages.
  const made = await call('agent.create', { name: 'Lead', provider: 'demo', model: 'demo-v1' });
  const agentId = made.body?.id as string;
  if (!agentId) throw new Error('agent.create did not return an id');
  for (let i = 1; i <= EXCHANGES; i++) {
    const text =
      i === EXCHANGES
        ? LAST
        : `Long message ${i} with enough words to take real height on the screen, number ${i}.`;
    const sent = await call('message.send', {
      agentId,
      text,
      clientMessageId: 'long-' + randomUUID(),
    });
    if (sent.status !== 200) throw new Error(`message.send ${i} returned ${sent.status}`);
  }
  // Wait until the demo replies are stored too, so the chat is really long.
  let count = 0;
  for (let t = 0; t < 120; t++) {
    const snap = (await call('workspace.snapshot', {})).body as any;
    count = (snap?.messages ?? []).filter((m: any) => m.agentId === agentId).length;
    if (count >= EXCHANGES * 2) break;
    await page.waitForTimeout(1000);
  }
  say(`built a chat with ${count} stored messages`);

  await page
    .getByRole('button', { name: new RegExp('^Lead\\b') })
    .first()
    .click();
  // Measure the first frame the newest user message is in the DOM, then one second later.
  // Passed as text so the loader adds no helper functions that the browser lacks.
  const script = `(async (needle) => {
    const find = () => Array.from(document.querySelectorAll('*'))
      .filter((el) => el.children.length === 0 && el.textContent && el.textContent.includes(needle)).pop();
    const scrollParent = (el) => {
      let node = el.parentElement;
      while (node) {
        const s = getComputedStyle(node);
        if (/(auto|scroll)/.test(s.overflowY) && node.scrollHeight > node.clientHeight + 4) return node;
        node = node.parentElement;
      }
      return undefined;
    };
    const distance = (box) => box.scrollHeight - box.scrollTop - box.clientHeight;
    let el;
    for (let frame = 0; frame < 600 && !el; frame++) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      el = find();
    }
    if (!el) return { found: false, first: -1, later: -1 };
    const box = scrollParent(el);
    if (!box) return { found: true, first: -2, later: -2 };
    const first = distance(box);
    await new Promise((r) => setTimeout(r, 1000));
    return { found: true, first, later: distance(box) };
  })(${JSON.stringify(LAST)})`;
  const result = (await page.evaluate(script)) as { found: boolean; first: number; later: number };
  say(
    `newest message found: ${result.found}; distance to bottom at first frame ${result.first}px, after 1s ${result.later}px`,
  );
  await page.screenshot({ path: `${shots}/r20-8e-long-chat-open.png` });
  ok = result.found && result.first >= 0 && result.first <= 4 && result.later <= 4;
} catch (error) {
  say(`error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  writeFileSync(notes, log.join('\n') + '\n');
}
console.log(ok ? 'PASS r20-8e long chat opens at newest' : 'FAIL r20-8e long chat opens at newest');
process.exit(ok ? 0 : 1);
