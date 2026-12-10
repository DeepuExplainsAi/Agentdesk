// Batch 24g on-screen probes for a waiting question next to a long answer.
// The offline demo provider has no tools, so the only pending question it can produce is the agent's
// intro question, which lives in Main chat. The long answer is sent into Main chat too, so both sit in
// the same conversation. Usage: npx tsx scripts/r19-21/question-probes.mts <tag> [q-desk|q-phone]
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const ids = process.argv.slice(3);
const LONG =
  'Make a plan for the launch of the new onboarding flow, with steps for design review, copy, testing on phones, and a rollout to one team first. Keep each step short.';

// In-page code is a string so the probe does not depend on how the bundler names inner functions.
const MEASURE_JS = String.raw`(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) }; };
  const tl = document.querySelector('.timeline');
  const q = document.querySelector('.question-list');
  const c = document.querySelector('.composer-area');
  const answers = Array.from(document.querySelectorAll('.timeline article.message')).filter((a) => !a.classList.contains('user'));
  const last = answers[answers.length - 1];
  const qr = r(q), tr = r(tl), cr = r(c), lr = r(last);
  // The part of the answer the reader can see: the answer clipped to the transcript window.
  const vis = lr && tr ? { t: Math.max(lr.t, tr.t), b: Math.min(lr.b, tr.b) } : null;
  const visiblePx = vis && vis.b > vis.t ? vis.b - vis.t : 0;
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
  return {
    question: qr, timeline: tr, composer: cr, lastAnswer: lr,
    answersCount: answers.length,
    cardBelowTranscript: !!(qr && tr) && qr.t >= tr.b - 1,
    cardAboveComposer: !!(qr && cr) && qr.b <= cr.t + 1,
    questionOverVisibleAnswerPx: ov(qr, vis),
    lastAnswerVisiblePx: visiblePx,
    lastAnswerHeightPx: lr ? lr.b - lr.t : 0,
    timelineHeightPx: tr ? tr.b - tr.t : 0,
  };
})()`;

type M = {
  question: { t: number; b: number } | null;
  timeline: { t: number; b: number } | null;
  composer: { t: number; b: number } | null;
  lastAnswer: { t: number; b: number } | null;
  answersCount: number;
  cardBelowTranscript: boolean;
  cardAboveComposer: boolean;
  questionOverVisibleAnswerPx: number;
  lastAnswerVisiblePx: number;
  lastAnswerHeightPx: number;
  timelineHeightPx: number;
};

async function measure(page: Page) {
  // Scroll to the newest message the way a reader would, then measure.
  await page.evaluate(() => {
    const t = document.querySelector('.timeline') as HTMLElement | null;
    if (t) t.scrollTop = t.scrollHeight;
  });
  await page.waitForTimeout(400);
  return (await page.evaluate(MEASURE_JS)) as M;
}

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, pass: boolean, detail: string) => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
const run = async (id: string, viewport: { width: number; height: number }) => {
  const s = await openSeededThread(browser, viewport, { userText: LONG, replyWait: 9000, conversation: 'main' });
  try {
    const m = await measure(s.page);
    await s.page.screenshot({ path: `artifacts/r19-21/screens/q-${id}-${tag}.png` });
    const detail =
      `card ${m.question ? m.question.t + '..' + m.question.b : 'absent'}, transcript ${m.timeline ? m.timeline.t + '..' + m.timeline.b : 'absent'}, composer top ${m.composer ? m.composer.t : 'absent'}; ` +
      `card below transcript: ${m.cardBelowTranscript}, card above composer: ${m.cardAboveComposer}; ` +
      `last answer ${m.lastAnswerHeightPx}px tall, ${m.lastAnswerVisiblePx}px visible in transcript; ` +
      `card over visible answer ${m.questionOverVisibleAnswerPx}px; transcript ${m.timelineHeightPx}px`;
    // Pass: the card sits in the flow between the transcript and the composer, covers none of the
    // visible answer, and at least 200px of the answer (or all of it if shorter) stays visible.
    const pass =
      m.question !== null &&
      m.lastAnswer !== null &&
      m.cardBelowTranscript &&
      m.cardAboveComposer &&
      m.questionOverVisibleAnswerPx === 0 &&
      m.lastAnswerVisiblePx >= Math.min(m.lastAnswerHeightPx, 200);
    report(id === 'desk' ? 'q-desk' : 'q-phone', pass, detail);
  } finally {
    await s.stop();
  }
};
try {
  if (ids.length === 0 || ids.includes('q-desk')) await run('desk', { width: 1440, height: 900 });
  if (ids.length === 0 || ids.includes('q-phone')) await run('phone', { width: 390, height: 844 });
} finally {
  await browser.close();
}
console.log(failures ? `FAIL question probes: ${failures}` : 'PASS question probes');
process.exitCode = failures ? 1 : 0;
