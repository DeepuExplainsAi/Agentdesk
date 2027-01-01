// R20-9 classification probe: on a fresh profile, find the controls the click-through recorded as
// no-ops, report where each one sits in the page, then press each once and report what changed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';

const NAMES = [
  ['button', 'All'],
  ['button', 'Avatar hue 260 option 0'],
  ['select', 'Enamel Outline Soft'],
  ['select', 'From identity Diamonds Windows Peaks'],
  ['button', 'Avatar shape 1'],
  ['select', 'default low medium high'],
  ['select', 'Model'],
] as const;
const out: string[] = [];
const say = (s: string) => {
  out.push(s);
  console.log(s);
};

// Marks every visible match with data-probe="<index>" and reports where it sits.
const FIND = `(() => {
  const want = ${JSON.stringify(NAMES)};
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const label = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.value || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
  const all = Array.from(document.querySelectorAll('button, select')).filter(visible);
  const rows = [];
  want.forEach(([tag, name], idx) => {
    const hits = all.filter((el) => el.tagName.toLowerCase() === tag && label(el) === name);
    hits.forEach((el, i) => {
      el.setAttribute('data-probe', idx + '-' + i);
      const chain = [];
      let p = el;
      for (let k = 0; k < 6 && p; k++, p = p.parentElement) chain.push((p.tagName + '.' + String(p.className).split(' ').slice(0, 2).join('.')).slice(0, 60));
      const dlg = el.closest('[role=dialog], dialog');
      const sec = el.closest('section');
      rows.push({ name, tag, i, value: el.value === undefined ? '' : el.value, options: el.tagName === 'SELECT' ? Array.from(el.options).map((o) => o.text).join('|').slice(0, 200) : '', inDialog: !!dlg, section: sec ? (sec.getAttribute('aria-label') || String(sec.className)).slice(0, 60) : '', chain: chain.join(' < ') });
    });
    if (!hits.length) rows.push({ name, tag, i: -1, missing: true });
  });
  return rows;
})()`;

const STATE = `(() => { const form = document.querySelector('section.agent-editor') || document.body; const h = (str) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(16); }; return { value: Array.from(document.querySelectorAll('select')).map((e) => e.value).join('|'), pressed: Array.from(document.querySelectorAll('[aria-pressed],[aria-selected]')).map((e) => e.getAttribute('aria-pressed') || e.getAttribute('aria-selected')).join(','), formMarkup: h(form.innerHTML), sidebarActive: Array.from(document.querySelectorAll('.sidebar-tabs button.active')).map((e) => (e.textContent || '').trim()).join(',') }; })()`;

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  await page.waitForTimeout(1500);
  const steps: Array<[string, () => Promise<void>]> = [
    ['home', async () => {}],
    ['after rail Agents', async () => { await page.getByRole('button', { name: 'Agents', exact: true }).first().click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(800); }],
  ];
  let rows: any[] = [];
  for (const [label, step] of steps) {
    await step();
    rows = (await page.evaluate(FIND)) as any[];
    say('-- ' + label);
    for (const r of rows) say('located: ' + JSON.stringify(r));
  }
  for (const r of rows.filter((x) => x.i >= 0)) {
    const sel = `[data-probe="${r.name ? NAMES.findIndex((n) => n[1] === r.name) : ''}-${r.i}"]`;
    const el = page.locator(sel).first();
    const before = await page.evaluate(STATE);
    if (r.tag === 'select') {
      const opts = (await el.locator('option').allInnerTexts()).map((t) => t.trim());
      const current = await el.inputValue();
      const values = await el.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      const nextValue = values.find((v) => v !== current) ?? current;
      await el.selectOption(nextValue).catch((e) => say('  select error: ' + (e as Error).message.slice(0, 120)));
      say(`pressed select "${r.name}": value ${JSON.stringify(current)} -> ${JSON.stringify(nextValue)}; values ${JSON.stringify(values)}`);
    } else {
      await el.click({ timeout: 4000 }).catch((e) => say('  click error: ' + (e as Error).message.slice(0, 120)));
      say(`pressed button "${r.name}"`);
    }
    await page.waitForTimeout(400);
    const after = await page.evaluate(STATE);
    say(`  state before ${JSON.stringify(before)}`);
    say(`  state after  ${JSON.stringify(after)}`);
  }
} catch (error) {
  say('error: ' + (error as Error).message);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
  mkdirSync('artifacts/r19-21/notes', { recursive: true });
  writeFileSync('artifacts/r19-21/notes/r20-9-no-op-probe.txt', out.join('\n') + '\n');
}
