// Batch 26 shell 3.3 (question card). A pending question is seeded straight into the database for
// the seeded thread. Measured at 1440 and 390: the card sits above the composer, the card is inside the
// window, the option list is the only scroller, and the header, the action row and (after the option
// list scrolls to its end) the last option row are inside the card and inside the window.
// Usage: npx tsx scripts/r19-21/batch26-question-card-check.mts <1440|390> <red|green> [one|six]
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';
import { seedPendingQuestion } from './seed-question.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const mode = process.argv[4] || 'one';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch26-question-card.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

const MEASURE = `(() => {
  const r2 = (r) => [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10);
  const vis = (el) => el && el.getClientRects().length > 0;
  const cards = [...document.querySelectorAll('.question-card')].filter(vis);
  const card = cards[0];
  if (!card) return { found: false };
  const composer = document.querySelector('.composer');
  const area = document.querySelector('.composer-area');
  const cr = card.getBoundingClientRect();
  const list = card.closest('.question-list');
  const opts = card.querySelector('.question-options');
  const header = card.querySelector('.question-head');
  const actions = card.querySelector('.question-actions');
  const rows = [...card.querySelectorAll('.question-option')];
  const last = rows[rows.length - 1];
  const scrollers = [];
  for (const el of [list, card, ...card.querySelectorAll('*')].filter(Boolean)) {
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    const oy = cs.overflowY;
    const scrolls = (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1;
    if (scrolls) scrollers.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ').filter(Boolean).join('.'));
  }
  const cs = getComputedStyle(card);
  const out = {
    found: true,
    window: [0, 0, innerWidth, innerHeight],
    card: r2(cr),
    cardHeight: Math.round(cr.height * 10) / 10,
    cardScroll: { scrollHeight: card.scrollHeight, clientHeight: card.clientHeight, overflowY: cs.overflowY },
    composer: composer ? r2(composer.getBoundingClientRect()) : null,
    composerArea: area ? r2(area.getBoundingClientRect()) : null,
    listOverflowY: list ? getComputedStyle(list).overflowY : null,
    scrollers,
    optionsRect: opts ? r2(opts.getBoundingClientRect()) : null,
    header: header ? r2(header.getBoundingClientRect()) : null,
    actions: actions ? r2(actions.getBoundingClientRect()) : null,
    optionCount: rows.length,
    lastOptionAtTop: last ? r2(last.getBoundingClientRect()) : null,
    cardCount: cards.length,
  };
  if (opts) {
    opts.scrollTop = opts.scrollHeight;
    out.lastOptionAfterScroll = last ? r2(last.getBoundingClientRect()) : null;
    out.optionsScrolledTo = opts.scrollTop;
    opts.scrollTop = 0;
  }
  out.cardBottomAboveComposer = !!composer && cr.bottom <= composer.getBoundingClientRect().top + 0.5;
  const inWin = (r) => r && r[0] >= -0.5 && r[1] >= -0.5 && r[2] <= innerWidth + 0.5 && r[3] <= innerHeight + 0.5;
  const inside = (inner, outer) => inner && outer && inner[0] >= outer[0] - 0.5 && inner[1] >= outer[1] - 0.5 && inner[2] <= outer[2] + 0.5 && inner[3] <= outer[3] + 0.5;
  out.cardInWindow = inWin(out.card);
  out.headerInCard = inside(out.header, out.card);
  out.actionsInCard = inside(out.actions, out.card);
  out.actionsInWindow = inWin(out.actions);
  out.lastRowInCard = inside(out.lastOptionAfterScroll, out.card);
  out.lastRowInWindow = inWin(out.lastOptionAfterScroll);
  out.cardNotScrolled = card.scrollHeight <= card.clientHeight + 1;
  const h = (sel) => { const e = card.querySelector(sel); return e && vis(e) ? Math.round(e.getBoundingClientRect().height) : null; };
  out.parts = { head: h('.question-head'), form: h('form'), fieldset: h('fieldset'), options: h('.question-options'), actions: h('.question-actions'), cardClient: card.clientHeight, cardScroll: card.scrollHeight };
  return out;
})()`;

async function main() {
  const browser = await chromium.launch(await chromiumOptions());
  let seeded;
  try {
    seeded = await openSeededThread(browser, { width, height });
    const page: Page = seeded.page;
    const options = [
      { label: 'Reports', hint: 'The shared reports folder' },
      { label: 'Drafts', hint: 'Keep it as a draft for review' },
      { label: 'Archive', hint: 'Move it to the archive folder' },
      { label: 'Team share', hint: 'Share it with the team space' },
      { label: 'Client copy', hint: 'Prepare a copy for the client' },
      { label: 'Something else', hint: 'Describe the place in your own words' },
    ];
    const count = mode === 'six' ? 6 : 1;
    for (let i = 0; i < count; i++)
      seedPendingQuestion({
        dataDir: seeded.dataDir,
        agentId: seeded.agentId,
        conversationId: seeded.threadId,
        text: `Question ${i + 1}: which folder should the report be saved in?`,
        options,
      });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Seeded thread' }).first().click().catch(() => {});
    await page.waitForSelector('.question-card', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(700);
    const m: any = await page.evaluate(MEASURE);
    const shot = `${shots}/batch26-question-card-${width}-${tag}${mode === 'six' ? '-six' : ''}.png`;
    await page.screenshot({ path: shot });
    say(`## ${width} ${tag} ${mode}`);
    say('```json\n' + JSON.stringify(m, null, 1) + '\n```');
    const checks = {
      cardFound: !!m.found,
      cardAboveComposer: !!m.cardBottomAboveComposer,
      cardInWindow: !!m.cardInWindow,
      onlyOptionListScrolls: !!m.found && m.scrollers.length === 1 && m.scrollers[0].startsWith('div.question-options'),
      headerInCard: !!m.headerInCard,
      actionsInCard: !!m.actionsInCard,
      actionsInWindow: !!m.actionsInWindow,
      lastRowInCard: !!m.lastRowInCard,
      lastRowInWindow: !!m.lastRowInWindow,
      cardNotScrolled: !!m.cardNotScrolled,
    };
    const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
    const ok = failed.length === 0;
    say(`${width} ${tag} ${mode} result: ${ok ? 'PASS' : 'FAIL'} card ${m.card} (height ${m.cardHeight}); composer ${m.composer}; window ${m.window}; scrollers ${JSON.stringify(m.scrollers)}; failed: ${failed.join(', ') || 'none'}; screenshot ${shot}`);
    console.log(`${width} ${tag} ${mode} result: ${ok ? 'PASS' : 'FAIL'} failed=[${failed.join(',')}]`);
    process.exitCode = ok ? 0 : 1;
  } finally {
    await browser.close();
    if (seeded) await seeded.stop();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
