// Batch 24o item 4 placement at a viewport: a server is killed during its first tools/call (after dispatch,
// so it is not retried under the reviewed contract). The failed row must be on screen with its plain
// sentence readable in full, its one action visible and clickable, and no toast over the row.
// Usage: VIEW_WIDTH=390 npx tsx scripts/r19-21/batch24o-item4-placement-check.mts <tag>
import { join, resolve } from 'node:path';
import { appendFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const tag = process.argv[2] || 'run';
const W = Number(process.env.VIEW_WIDTH || 1440);
const H = W === 390 ? 844 : 900;
const FIXTURE = resolve('tests/fixtures/mcp-server.mjs');
const SENTENCE = 'MCP process ended before responding';
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch24o-item4-placement.md';
mkdirSync(shots, { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};
const browser = await chromium.launch(await chromiumOptions());
const stack = await startStack();
let ok = false;
try {
  const { page } = await freshOwner(browser, stack.webUrl, { width: W, height: H });
  await page.getByRole('button', { name: 'Library', exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'MCP servers', exact: true }).first().click();
  await page.waitForTimeout(800);
  await page.getByLabel('MCP server name').fill('Flaky');
  await page.getByLabel('Absolute executable path').fill(process.execPath);
  await page
    .getByLabel('Arguments JSON array')
    .fill(JSON.stringify([FIXTURE, `--exit-once=${join(stack.dataDir, 'flaky-once')}`]));
  await page.getByRole('button', { name: 'Add MCP server', exact: true }).click();
  await page.getByRole('button', { name: 'List tools for Flaky' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'List tools for Flaky' }).click();
  await page.waitForTimeout(1500);
  const group = page
    .locator('.settings-group')
    .filter({ hasText: 'Fixture echo only' })
    .filter({ has: page.locator('strong', { hasText: /^echo$/ }) })
    .first();
  await group.waitFor({ timeout: 30000 });
  await group.locator('button').last().click();
  await page
    .getByRole('button', { name: 'Approve echo', exact: true })
    .first()
    .waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Approve echo', exact: true }).first().click();
  await page.getByText(SENTENCE, { exact: true }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  const m = (await page.evaluate(`(() => {
    const vh = innerHeight, vw = innerWidth;
    const inView = (r) => r.top >= 0 && r.bottom <= vh && r.left >= 0 && r.right <= vw;
    const sentenceEl = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && (e.textContent || '').trim() === '${SENTENCE}');
    const row = sentenceEl ? sentenceEl.closest('.settings-group, article, section, li') : null;
    const actions = row ? [...row.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Test this server') : [];
    const action = actions[0] || null;
    const sr = sentenceEl ? sentenceEl.getBoundingClientRect() : null;
    const ar = action ? action.getBoundingClientRect() : null;
    const rr = row ? row.getBoundingClientRect() : null;
    const toast = document.querySelector('.toast');
    const tr = toast && toast.getClientRects().length ? toast.getBoundingClientRect() : null;
    const hit = ar ? document.elementFromPoint(ar.left + ar.width / 2, ar.top + ar.height / 2) : null;
    const clickable = !!hit && (hit === action || action.contains(hit));
    const overlaps = (a, b) => !!a && !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    return {
      sentenceFound: !!sentenceEl,
      sentenceInView: !!sr && inView(sr),
      actionFound: !!action,
      actionInView: !!ar && inView(ar),
      actionClickable: clickable,
      rowInView: !!rr && rr.top >= 0 && rr.bottom <= vh,
      toastShown: !!tr,
      toastOverRow: overlaps(tr, rr),
      toastOverAction: overlaps(tr, ar),
      toastBox: tr ? [Math.round(tr.top), Math.round(tr.bottom)] : null,
      rowBox: rr ? [Math.round(rr.top), Math.round(rr.bottom)] : null,
    };
  })()`)) as Record<string, unknown>;
  say(`${W} ${tag} measure: ${JSON.stringify(m)}`);
  ok =
    m.sentenceFound === true &&
    m.sentenceInView === true &&
    m.actionFound === true &&
    m.actionInView === true &&
    m.actionClickable === true &&
    m.rowInView === true &&
    m.toastOverRow === false &&
    m.toastOverAction === false;
  await page.screenshot({ path: `${shots}/batch24o-item4-placement-${W}-${tag}.png` });
  say(`${W} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${W} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser.close();
  await stack.stop();
}
process.exitCode = ok ? 0 : 1;
