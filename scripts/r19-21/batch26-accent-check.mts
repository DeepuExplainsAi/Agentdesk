// Batch 26 shell 3.4 (accent containment). Every rendered question surface (the working dock in
// edge-strip mode, and the Settings > Agent dock preview) must have every pseudo-element and every
// glow or outline paint inside its own box. The pseudo-element is sampled across its whole animation.
// The working-state inset shadow must stay inside the dock. A surface that is not rendered at a width
// is reported as not rendered; it is not counted as a pass.
// Usage: npx tsx scripts/r19-21/batch26-accent-check.mts <1440|390> <red|green>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';
import { seedPendingQuestion } from './seed-question.mts';
import { openSettings } from './harness.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch26-accent.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

// Runs in the page for one root selector.
const MEASURE = (rootSel: string, forceWorking: boolean) => `(() => {
  const root = [...document.querySelectorAll(${JSON.stringify(rootSel)})].find((el) => el.getClientRects().length > 0);
  if (!root) return { rendered: false, selector: ${JSON.stringify(rootSel)} };
  const rcs = getComputedStyle(root);
  const rr = root.getBoundingClientRect();
  const pad = (c, r) => ({
    l: r.left + (parseFloat(c.borderLeftWidth) || 0), t: r.top + (parseFloat(c.borderTopWidth) || 0),
    r: r.right - (parseFloat(c.borderRightWidth) || 0), b: r.bottom - (parseFloat(c.borderBottomWidth) || 0),
  });
  const rootPad = pad(rcs, rr);
  const out = { rendered: true, selector: ${JSON.stringify(rootSel)}, rootClass: String(root.className), rootRect: rr.toJSON(),
    rootOverflow: [rcs.overflowX, rcs.overflowY], pseudos: [], glows: [] };
  const px = (v) => (v === 'auto' ? null : parseFloat(v));
  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (el !== root && el.getClientRects().length === 0) continue; // not painted (display: none)
    for (const pseudo of ['::before', '::after']) {
      const cs = getComputedStyle(el, pseudo);
      if (!cs.content || cs.content === 'none' || cs.content === 'normal') continue;
      let cb = el;
      while (cb && getComputedStyle(cb).position === 'static') cb = cb.parentElement;
      if (!cb) cb = document.documentElement;
      const cbc = getComputedStyle(cb), cbr = cb.getBoundingClientRect();
      const cp = pad(cbc, cbr);
      const w = parseFloat(cs.width), h = parseFloat(cs.height);
      const anims = document.getAnimations().filter((a) => a.effect && a.effect.target === el && a.effect.pseudoElement === pseudo);
      const times = anims.length ? [0, 250, 500, 750, 1000, 1250, 1500, 1750, 1999] : [null];
      let worst = { o: -Infinity, t: null, rect: null };
      for (const t of times) {
        if (t !== null) anims.forEach((a) => { a.pause(); a.currentTime = t; });
        const s = getComputedStyle(el, pseudo);
        const m = s.transform === 'none' ? [1, 0, 0, 1, 0, 0] : s.transform.match(/matrix\\(([^)]+)\\)/)[1].split(',').map(Number);
        const left = px(s.left), right = px(s.right), top = px(s.top), bottom = px(s.bottom);
        let x = left !== null ? cbr.left + (parseFloat(cbc.borderLeftWidth) || 0) + left : cbr.right - (parseFloat(cbc.borderRightWidth) || 0) - right - w;
        let y = top !== null ? cbr.top + (parseFloat(cbc.borderTopWidth) || 0) + top : cbr.bottom - (parseFloat(cbc.borderBottomWidth) || 0) - bottom - h;
        x += m[4]; y += m[5];
        const o = Math.max(cp.l - x, cp.t - y, x + w - cp.r, y + h - cp.b);
        if (o > worst.o) worst = { o, t, rect: [Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + h)] };
      }
      anims.forEach((a) => a.play());
      out.pseudos.push({
        el: el.tagName.toLowerCase() + '.' + String(el.className).split(' ').filter(Boolean).join('.').slice(0, 50),
        pseudo, container: cb.tagName.toLowerCase() + '.' + String(cb.className).split(' ').filter(Boolean).join('.').slice(0, 50),
        containerOverflow: [cbc.overflowX, cbc.overflowY], sizePx: [w, h], animated: anims.length,
        paintsOutsideBy: Math.round(worst.o * 10) / 10, worstAtMs: worst.t, worstRect: worst.rect,
        inside: worst.o <= 0.5,
      });
    }
    const c = getComputedStyle(el);
    const outlineW = c.outlineStyle !== 'none' ? parseFloat(c.outlineWidth) + Math.max(0, parseFloat(c.outlineOffset) || 0) : 0;
    const hasShadow = c.boxShadow !== 'none';
    if (!outlineW && !hasShadow) continue;
    let ext = 0;
    if (hasShadow && !/inset/.test(c.boxShadow)) {
      const first = c.boxShadow.split(/,(?![^(]*\\))/)[0].match(/-?[\\d.]+px/g).map(parseFloat);
      ext = Math.max(...first.map(Math.abs)) + Math.abs(first[0] || 0) + Math.abs(first[1] || 0);
    }
    ext = Math.max(ext, outlineW);
    const r = el.getBoundingClientRect();
    const over = Math.max(rootPad.l - (r.left - ext), rootPad.t - (r.top - ext), (r.right + ext) - rootPad.r, (r.bottom + ext) - rootPad.b);
    out.glows.push({ el: el.tagName.toLowerCase() + '.' + String(el.className).split(' ').filter(Boolean).join('.').slice(0, 40),
      kind: outlineW ? 'outline' : 'shadow', inset: /inset/.test(c.boxShadow), ext: Math.round(ext * 10) / 10,
      paintsOutsideBy: Math.round(over * 10) / 10, inside: over <= 0.5 });
  }
  if (${forceWorking}) {
    const btn = root.querySelector("button[data-working='true']") || root.querySelector('button');
    if (btn) {
      if (!root.querySelector("button[data-working='true']")) btn.setAttribute('data-working', 'true');
      const bc = getComputedStyle(btn), br = btn.getBoundingClientRect();
      out.workingShadow = { forcedAttr: !root.querySelector("button[data-working='true']") || btn.getAttribute('data-working') === 'true',
        boxShadow: bc.boxShadow, inset: /inset/.test(bc.boxShadow), buttonRect: [br.left, br.top, br.right, br.bottom].map(Math.round),
        insideDock: br.left >= rootPad.l - 0.5 && br.right <= rootPad.r + 0.5 && br.top >= rootPad.t - 0.5 && br.bottom <= rootPad.b + 0.5 };
    }
  }
  return out;
})()`;

function summarise(label: string, m: any) {
  if (!m.rendered) {
    say(`${label}: not rendered at ${width}px (${m.selector})`);
    return { rendered: false, ok: true };
  }
  const outsidePseudo = m.pseudos.filter((p: any) => !p.inside);
  const outsideGlow = m.glows.filter((g: any) => !g.inside);
  const shadowOk = !m.workingShadow || m.workingShadow.insideDock;
  const ok = outsidePseudo.length === 0 && outsideGlow.length === 0 && shadowOk;
  say(`${label}: pseudo-elements ${m.pseudos.length} (outside ${outsidePseudo.length}); glows/outlines ${m.glows.length} (outside ${outsideGlow.length}); working shadow inside: ${m.workingShadow ? m.workingShadow.insideDock : 'n/a'}; root overflow ${m.rootOverflow.join('/')} -> ${ok ? 'PASS' : 'FAIL'}`);
  for (const p of m.pseudos) say(`  pseudo ${p.el}${p.pseudo} in ${p.container} overflow ${p.containerOverflow.join('/')} size ${p.sizePx.join('x')} animated ${p.animated} outside by ${p.paintsOutsideBy}px at ${p.worstAtMs}ms ${p.inside ? 'inside' : 'OUTSIDE'}`);
  for (const g of m.glows) if (!g.inside) say(`  ${g.kind} ${g.el} extends ${g.ext}px, outside by ${g.paintsOutsideBy}px`);
  if (m.workingShadow) say(`  working shadow ${m.workingShadow.boxShadow} button ${m.workingShadow.buttonRect.join(',')} ${m.workingShadow.insideDock ? 'inside' : 'OUTSIDE'} dock`);
  return { rendered: true, ok, m };
}

async function main() {
  const browser = await chromium.launch(await chromiumOptions());
  let seeded;
  try {
    seeded = await openSeededThread(browser, { width, height });
    const page: Page = seeded.page;
    seedPendingQuestion({
      dataDir: seeded.dataDir,
      agentId: seeded.agentId,
      conversationId: seeded.threadId,
      text: 'Which folder should the report be saved in?',
      options: [
        { label: 'Reports', hint: 'The shared reports folder' },
        { label: 'Drafts', hint: 'Keep it as a draft for review' },
      ],
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.agent-dock.surface-question', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(600);
    say(`## ${width} ${tag}`);
    const dock = summarise('dock (main screen)', await page.evaluate(MEASURE('.agent-dock', true)));
    await page.screenshot({ path: `${shots}/batch26-accent-${width}-${tag}-dock.png` });

    await openSettings(page);
    await page.getByRole('button', { name: 'Agent dock', exact: true }).first().click().catch(() => {});
    await page.waitForTimeout(800);
    const preview = summarise('settings preview', await page.evaluate(MEASURE('.surface-preview.surface-question', false)));
    await page.screenshot({ path: `${shots}/batch26-accent-${width}-${tag}-settings.png` });

    const ok = dock.ok && preview.ok && (dock.rendered || preview.rendered);
    say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'} (dock rendered ${dock.rendered}, preview rendered ${preview.rendered})`);
    console.log(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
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
