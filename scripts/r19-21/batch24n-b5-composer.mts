// Batch 24n B5 (batch 24g item 2): the context line under the composer must not move when a draft
// grows. Types a 14-line draft into the seeded composer at 1440x900 and measures the composer height,
// the draft's scroll height, and the top of the context line, before and after.
// Usage: npx tsx scripts/r19-21/batch24n-b5-composer.mts <tag>
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';
// @ts-expect-error plain .mjs helper
import { b5Verdict } from './b5-verdict.mjs';

const tag = process.argv[2] || 'run';
const DRAFT = Array.from({ length: 14 }, (_, i) => `draft line ${i + 1}`).join('\n');

const MEASURE = `(() => {
  const area = document.querySelector('textarea[placeholder^="Message"]');
  const matches = Array.from(document.querySelectorAll('body *')).filter((el) =>
    el.textContent.trim().startsWith('Context estimate'),
  );
  const hint = matches.sort((a, b) => a.textContent.length - b.textContent.length)[0];
  if (!area || !hint) return { ok: false, area: !!area, hint: !!hint };
  return {
    ok: true,
    textareaHeightPx: Math.round(area.getBoundingClientRect().height),
    draftScrollHeightPx: area.scrollHeight,
    contextLineTopPx: Math.round(hint.getBoundingClientRect().top),
  };
})()`;

const browser = await chromium.launch(await chromiumOptions());
try {
  const s = await openSeededThread(browser, { width: 1440, height: 900 }, { replyWait: 4000 });
  const page = s.page;
  try {
    const before = (await page.evaluate(MEASURE)) as any;
    await page.locator('textarea[placeholder^="Message"]').fill(DRAFT);
    await page.waitForTimeout(600);
    const after = (await page.evaluate(MEASURE)) as any;
    await page.screenshot({ path: `artifacts/r19-21/screens/batch24n-b5-composer-${tag}.png` });
    const verdict = b5Verdict(before, after);
    console.log(
      `${verdict.label} b5-composer: before=${JSON.stringify(before)} after=${JSON.stringify(after)}`,
    );
    process.exitCode = verdict.exitCode;
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
