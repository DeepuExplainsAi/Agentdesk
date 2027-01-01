// Batch 25 E3: picking an agent opens its thread (composer visible, agent row selected), and the
// Toggle sidebar button keeps at least 24 px clear of the bottom edge.
// Usage: npx tsx scripts/r19-21/batch25-e3-pick-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings, commandCaller } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-e3-pick.md';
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
  const hit = page.locator('.agent-hit[title="Atlas"]');
  if (!(await hit.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Toggle sidebar', exact: true }).click();
  }
  await hit.first().click();
  await page.waitForTimeout(1200);
  const m = (await page.evaluate(`(() => {
    const vis = (el) => !!el && el.getClientRects().length > 0;
    const composer = document.querySelector('form.composer');
    const selected = document.querySelector('.agent-row.selected .agent-hit');
    const toggle = [...document.querySelectorAll('[aria-label="Toggle sidebar"]')].find((e) => e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0);
    const tb = toggle ? toggle.getBoundingClientRect() : null;
    return {
      composer: vis(composer),
      selectedAgent: selected ? selected.getAttribute('title') : null,
      topbarAgent: (composer?.querySelector('textarea')?.getAttribute('placeholder') || '').includes('Atlas'),
      toggleBottomGap: tb ? Math.round(innerHeight - tb.bottom) : null,
      toggleTop: tb ? Math.round(tb.top) : null,
    };
  })()`)) as {
    composer: boolean;
    selectedAgent: string | null;
    topbarAgent: boolean;
    toggleBottomGap: number | null;
    toggleTop: number | null;
  };
  say(`${width} ${tag} measure: ${JSON.stringify(m)}`);
  ok =
    m.composer && (m.selectedAgent === 'Atlas' || m.topbarAgent) && (m.toggleBottomGap ?? 0) >= 24;
  await page.screenshot({ path: `${shots}/batch25-e3-${width}-${tag}.png` });
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
