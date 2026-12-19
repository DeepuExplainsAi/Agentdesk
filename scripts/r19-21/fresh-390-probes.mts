// Batch 24h item 3: a fresh owner at 390 wide. Checks the sidebar toggle against the bottom edge and
// whether the thread opens when an agent is picked. Each state is measured and screenshotted.
// Usage: npx tsx scripts/r19-21/fresh-390-probes.mts <tag>
import { randomBytes } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, commandCaller } from './harness.mts';

const tag = process.argv[2] || 'run';
const VIEW = { width: 390, height: 844 };
// In-page code is a string so the probe does not depend on how the bundler names inner functions.
const MEASURE_JS = String.raw`(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
  const toggle = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('aria-label') === 'Toggle sidebar' || b.title === 'Toggle sidebar');
  const composer = document.querySelector('form.composer');
  const sidebar = document.querySelector('aside.sidebar');
  return {
    toggle: r(toggle), toggleFound: !!toggle,
    composer: r(composer), composerVisible: !!composer && composer.getBoundingClientRect().width > 0,
    sidebarOpen: !!sidebar && sidebar.classList.contains('mobile-open'),
    viewportH: window.innerHeight,
    path: location.pathname + location.hash,
  };
})()`;
type M = {
  toggle: { t: number; b: number; l: number; r: number; h: number } | null;
  toggleFound: boolean;
  composer: { t: number; b: number } | null;
  composerVisible: boolean;
  sidebarOpen: boolean;
  viewportH: number;
  path: string;
};

const stack = await startStack();
const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, pass: boolean, detail: string) => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
const describe = (m: M) =>
  `toggle ${m.toggle ? m.toggle.t + '..' + m.toggle.b + ' (h ' + m.toggle.h + ')' : 'absent'}, ` +
  `composer ${m.composerVisible && m.composer ? m.composer.t + '..' + m.composer.b : 'absent'}, sidebar open ${m.sidebarOpen}, ` +
  `viewport ${m.viewportH}, path ${m.path}`;
// The toggle is clear of the bottom edge when it is fully inside the viewport with a margin.
const clear = (m: M) => !!m.toggle && m.toggle.t >= 0 && m.toggle.b <= m.viewportH - 8;

try {
  const context = await browser.newContext({ viewport: VIEW, extraHTTPHeaders: { Origin: stack.webUrl } });
  const page: Page = await context.newPage();
  page.on('dialog', (d) => void d.accept());
  await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email').waitFor({ timeout: 90000 });
  await page.getByLabel('Email').fill('owner@example.test');
  await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
  await page.getByRole('button', { name: 'Create owner' }).click();
  await page.waitForFunction(() => !document.body.innerText.includes('Create owner account'), null, { timeout: 60000 });
  const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
  await welcome.waitFor({ timeout: 15000 }).then(() => welcome.click(), () => {});
  await page.waitForTimeout(800);

  // State 1: fresh owner, no agent picked.
  const m1 = (await page.evaluate(MEASURE_JS)) as M;
  await page.screenshot({ path: `artifacts/r19-21/screens/fresh390-noagent-${tag}.png` });
  report('fresh390-noagent', clear(m1), describe(m1));

  // State 2: an agent exists and is picked from the sidebar.
  const call = commandCaller(page);
  await call('agent.create', { name: 'Lead' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /^Lead\b/ }).first().click().catch(() => {});
  await page.waitForTimeout(1200);
  const m2 = (await page.evaluate(MEASURE_JS)) as M;
  await page.screenshot({ path: `artifacts/r19-21/screens/fresh390-agent-${tag}.png` });
  // Pass: the thread (composer) is on screen after the agent is picked, and the toggle is clear.
  report('fresh390-agent', m2.composerVisible && clear(m2), describe(m2));
} finally {
  await browser.close();
  await stack.stop();
}
console.log(failures ? `FAIL fresh 390 probes: ${failures}` : 'PASS fresh 390 probes');
process.exitCode = failures ? 1 : 0;
