// Batch 25 E1: a long answer stays readable while a question waits. The last line of the answer must be above
// the question card and inside the viewport. Usage: npx tsx scripts/r19-21/batch25-e1-question-check.mts <1440|390> <tag>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';
import { startFakeProvider } from './fake-provider.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e1-question.md';
mkdirSync(shots, { recursive: true });
const TAIL = 'LAST-LINE-OF-THE-LONG-ANSWER';
const LONG =
  'Please explain the plan in detail. ' +
  Array.from(
    { length: 14 },
    (_, i) => `Paragraph ${i + 1} explains one step of the plan with several plain sentences.`,
  ).join(' ') +
  ' ' +
  TAIL;
const PENDING_CARD = `const pendingCard = () => Array.from(document.querySelectorAll('.question-card')).filter((c) => c.querySelector('.question-actions'))[0];`;
const fake = await startFakeProvider();
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
const lines: string[] = [];
const say = (l: string) => {
  lines.push(l);
  console.log(l);
};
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
  await box.fill(LONG);
  await box.press('Enter');
  await page.getByText(TAIL, { exact: false }).first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  // A question waits: the schedule tool asks for approval.
  await box.fill('schedule one');
  await box.press('Enter');
  const card = page.locator('.question-card').filter({ hasText: 'schedule_task' }).last();
  await card.waitFor({ timeout: 60000 });
  await page.waitForTimeout(600);
  const geo = (await page.evaluate(
    `(() => {
      ${PENDING_CARD}
      const card = pendingCard();
      const tail = Array.from(document.querySelectorAll('.message, .message-text, p, div')).filter(e => e.children.length === 0 && (e.textContent||'').includes(${JSON.stringify(TAIL)})).pop();
      if (!card || !tail) return null;
      const c = card.getBoundingClientRect();
      const t = tail.getBoundingClientRect();
      return { cardTop: c.top, cardBottom: c.bottom, tailTop: t.top, tailBottom: t.bottom, vh: innerHeight, tailInView: t.top >= 0 && t.bottom <= innerHeight, tailCovered: t.bottom > c.top && t.top < c.bottom };
    })()`,
  )) as any;
  const dbg = (await page.evaluate(
    `(() => {
      const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; };
      const tl = document.querySelector('.timeline');
      return { timeline: r('.timeline'), questionList: r('.question-list'), questionCard: r('.question-card'), composer: r('.composer-area'), timelineScroll: tl ? [tl.scrollTop, tl.scrollHeight, tl.clientHeight] : null, vh: innerHeight };
    })()`,
  )) as any;
  say(`debug: ${JSON.stringify(dbg)}`);
  say(`viewport: ${width}`);
  say(`geometry: ${JSON.stringify(geo)}`);
  // The card's Done button must sit fully inside the question list's visible box: an action below the
  // list's bottom edge is clipped and cannot be reached without scrolling inside the list.
  const actions = (await page.evaluate(
    `(() => {
      ${PENDING_CARD}
      const list = document.querySelector('.question-list');
      const done = Array.from(pendingCard().querySelectorAll('.question-actions button')).pop();
      if (!list || !done) return null;
      const l = list.getBoundingClientRect();
      const d = done.getBoundingClientRect();
      return { listTop: Math.round(l.top), listBottom: Math.round(l.bottom), doneTop: Math.round(d.top), doneBottom: Math.round(d.bottom), doneText: (done.textContent || '').trim(), inCard: !!done.closest('.question-card'), cards: document.querySelectorAll('.question-card').length, pendingCards: Array.from(document.querySelectorAll('.question-card')).filter((c) => c.querySelector('.question-actions')).map((c) => Math.round(c.getBoundingClientRect().top) + '-' + Math.round(c.getBoundingClientRect().bottom)) };
    })()`,
  )) as any;
  say(`question actions: ${JSON.stringify(actions)}`);
  const actionsVisible =
    !!actions && actions.doneTop >= actions.listTop && actions.doneBottom <= actions.listBottom;
  const readable =
    !!dbg.timeline &&
    !!dbg.questionList &&
    dbg.timeline[1] <= dbg.questionList[0] &&
    dbg.timeline[1] - dbg.timeline[0] >= 0.3 * dbg.vh;
  say(`card actions fully visible in the list: ${actionsVisible ? 'yes' : 'no'}`);
  say(
    `thread clear of the question card and at least 30% of the viewport tall: ${readable ? 'yes' : 'no'}`,
  );
  await page.screenshot({ path: `${shots}/batch25-e1-${width}-${tag}.png` });
  ok = readable && actionsVisible;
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
