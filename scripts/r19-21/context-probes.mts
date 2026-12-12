// Batch 24g item 2: the context-estimate line must keep its own row when the composer grows.
// Usage: npx tsx scripts/r19-21/context-probes.mts <tag> [ctx-desk|ctx-phone]
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const ids = process.argv.slice(3);
const LONG =
  'Make a plan for the launch of the new onboarding flow, with steps for design review, copy, testing on phones, and a rollout to one team first. Keep each step short.';
// Enough lines to grow the composer to its maximum height.
const DRAFT = Array.from({ length: 14 }, (_, i) => `Draft line ${i + 1} for the composer growth check.`).join('\n');

const MEASURE_JS = String.raw`(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; };
  const ctx = document.querySelector('.composer-area > small');
  const form = document.querySelector('form.composer');
  const ta = document.querySelector('form.composer textarea');
  const c = r(ctx), f = r(form);
  const overlap = c && f ? Math.max(0, Math.min(c.b, f.b) - Math.max(c.t, f.t)) : 0;
  return {
    context: c, form: f,
    textareaPx: ta ? Math.round(ta.getBoundingClientRect().height) : 0,
    overlapPx: overlap,
    contextAboveForm: !!(c && f) && c.b <= f.t + 1,
  };
})()`;

type M = {
  context: { t: number; b: number } | null;
  form: { t: number; b: number } | null;
  textareaPx: number;
  overlapPx: number;
  contextAboveForm: boolean;
};

async function measure(page: Page): Promise<M> {
  return (await page.evaluate(MEASURE_JS)) as M;
}

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, pass: boolean, detail: string) => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
const run = async (name: 'desk' | 'phone', viewport: { width: number; height: number }) => {
  const s = await openSeededThread(browser, viewport, { userText: LONG, replyWait: 9000 });
  try {
    const before = await measure(s.page);
    await s.page.locator('form.composer textarea').fill(DRAFT);
    await s.page.waitForTimeout(600);
    const after = await measure(s.page);
    // Attachment chips are the other path that adds height inside the composer.
    await s.page.locator('form.composer input[type="file"]').first().setInputFiles(
      Array.from({ length: 8 }, (_, i) => ({ name: `note-${i + 1}.txt`, mimeType: 'text/plain', buffer: Buffer.from('chip ' + i) })),
    );
    await s.page.waitForTimeout(800);
    const attached = await measure(s.page);
    await s.page.screenshot({ path: `artifacts/r19-21/screens/ctx-${name}-${tag}.png` });
    const detail =
      `draft: textarea ${before.textareaPx}px -> ${after.textareaPx}px, context over composer ${after.overlapPx}px; ` +
      `8 attachments: context ${attached.context ? attached.context.t + '..' + attached.context.b : 'absent'}, ` +
      `form ${attached.form ? attached.form.t + '..' + attached.form.b : 'absent'}, ` +
      `context over composer ${attached.overlapPx}px, context above composer: ${attached.contextAboveForm}`;
    // Pass: with the draft and with 8 attachments the context line stays in its own row above the composer.
    report(
      name === 'desk' ? 'ctx-desk' : 'ctx-phone',
      after.overlapPx === 0 && attached.overlapPx === 0 && attached.contextAboveForm && after.contextAboveForm,
      detail,
    );
  } finally {
    await s.stop();
  }
};
try {
  if (ids.length === 0 || ids.includes('ctx-desk')) await run('desk', { width: 1440, height: 900 });
  if (ids.length === 0 || ids.includes('ctx-phone')) await run('phone', { width: 390, height: 844 });
} finally {
  await browser.close();
}
console.log(failures ? `FAIL context probes: ${failures}` : 'PASS context probes');
process.exitCode = failures ? 1 : 0;
