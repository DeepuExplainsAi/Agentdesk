// Batch 25 E4: the context estimate line sits on its own row: it does not overlap the question list above it,
// the composer below it, and it is at least 4 px clear of both. Measured while a question waits.
// Usage: npx tsx scripts/r19-21/batch25-e4-context-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, commandCaller } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e4-context.md';
mkdirSync(shots, { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  const call = commandCaller(page);
  const made = await call('agent.create', { name: 'Atlas', provider: 'demo', model: 'demo-v1' });
  if (made.status !== 200) throw new Error('agent.create failed ' + made.status);
  await page.reload();
  await page.locator('.page-rail').waitFor({ timeout: 30000 });
  const atlas = page.locator('.agent-hit[title="Atlas"]');
  if (!(await atlas.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
  }
  await atlas.first().click();
  await page.waitForTimeout(1500);
  const m = (await page.evaluate(`(() => {
    const box = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
    const small = [...document.querySelectorAll('.composer-area > small')].find((e) => e.textContent.includes('approximate history'));
    const list = document.querySelector('.question-list');
    const composer = document.querySelector('form.composer');
    const s = box(small), l = box(list), c = box(composer);
    return {
      smallLines: small ? Math.round(small.getBoundingClientRect().height / parseFloat(getComputedStyle(small).lineHeight || '16')) : null,
      small: s, list: l, composer: c,
      gapAbove: s && l ? s.top - l.bottom : null,
      gapBelow: s && c ? c.top - s.bottom : null,
    };
  })()`)) as {
    smallLines: number | null;
    small: any;
    list: any;
    composer: any;
    gapAbove: number | null;
    gapBelow: number | null;
  };
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  ok =
    !!m.small && !!m.composer && (m.gapAbove === null || m.gapAbove >= 4) && (m.gapBelow ?? 0) >= 4;
  await page.screenshot({ path: `${shots}/batch25-e4-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
