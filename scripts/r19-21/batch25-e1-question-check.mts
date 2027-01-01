// Batch 25 E1: a question waits and the thread stays readable above it. Criteria, all measured in the browser:
//  - the question card's height is at most max(240px, 45% of the viewport);
//  - the card's action buttons sit fully inside the card, and the card fully inside the viewport (nothing clips);
//  - the thread ends above the question list (no overlap) and is at least 180px tall.
// A failed measurement or a failed criterion exits nonzero.
// Usage: npx tsx scripts/r19-21/batch25-e1-question-check.mts <1440|390> <tag>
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
const fake = await startFakeProvider();
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
const lines: string[] = [];
const say = (l: string) => {
  lines.push(l);
  console.log(l);
};
// Page-side helper: the first pending question card (the one the keyboard shortcuts answer).
const FIRST_PENDING = `(() => Array.from(document.querySelectorAll('.question-card')).filter((c) => c.querySelector('.question-actions'))[0])()`;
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
  await box.fill('schedule one');
  await box.press('Enter');
  await page
    .locator('.question-card')
    .filter({ hasText: 'schedule_task' })
    .last()
    .waitFor({ timeout: 60000 });
  await page.waitForTimeout(600);
  const m = (await page.evaluate(
    `(() => {
      const card = ${FIRST_PENDING};
      const list = document.querySelector('.question-list');
      const tl = document.querySelector('.timeline');
      const composer = document.querySelector('.composer-area');
      if (!card || !list || !tl) return null;
      const r = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), height: Math.round(b.height) }; };
      const buttons = Array.from(card.querySelectorAll('.question-actions button')).map((b) => ({ label: (b.textContent || '').trim(), ...r(b) }));
      return { vh: innerHeight, card: r(card), list: r(list), timeline: r(tl), composer: composer ? r(composer) : null, buttons };
    })()`,
  )) as any;
  say(`measure: ${JSON.stringify(m)}`);
  if (!m) throw new Error('measurement failed: no pending card, list, or thread');
  const capPx = Math.max(240, 0.45 * m.vh);
  const cardCapOk = m.card.height <= capPx + 1;
  const actionsInCard =
    m.buttons.length >= 2 &&
    m.buttons.every((b: any) => b.top >= m.card.top && b.bottom <= m.card.bottom && b.bottom <= m.vh);
  // The list scrolls and clips at its own edge, so the actions must also sit inside the list's box.
  const actionsInList =
    m.buttons.length >= 2 &&
    m.buttons.every((b: any) => b.top >= m.list.top && b.bottom <= m.list.bottom);
  const threadClear = m.timeline.bottom <= m.list.top;
  const threadTall = m.timeline.height >= 180;
  say(
    `card height ${m.card.height}px, cap max(240, 45% of ${m.vh}) = ${Math.round(capPx)}px: ${cardCapOk ? 'yes' : 'no'}`,
  );
  say(
    `action buttons fully inside the card and viewport: ${actionsInCard ? 'yes' : 'no'}; inside the list box (no clip): ${actionsInList ? 'yes' : 'no'}`,
  );
  say(
    `thread clear of the question list: ${threadClear ? 'yes' : 'no'}; thread height ${m.timeline.height}px (need >= 180): ${threadTall ? 'yes' : 'no'}`,
  );
  await page.screenshot({ path: `${shots}/batch25-e1-${width}-${tag}.png` });
  ok = cardCapOk && actionsInCard && actionsInList && threadClear && threadTall;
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
