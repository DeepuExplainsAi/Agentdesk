// Batch 24i part B: measured probes for four by-eye lines in settings-by-eye.md (100% scale, 1440x900).
// Usage: npx tsx scripts/r19-21/by-eye-probes.mts <tag> [gen|app|prof|prov]
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const tag = process.argv[2] || 'run';
const ids = process.argv.slice(3);

// Element helpers run in the page as strings (the __name note in memory.md applies to named inner functions).
const HELPERS = String.raw`
  const box = (e) => { const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right, cy: (b.top + b.bottom) / 2 }; };
  const findText = (sel, text) => Array.from(document.querySelectorAll(sel)).find((e) => e.textContent.trim() === text || e.textContent.trim().startsWith(text));
  // Deepest element whose own text is the given text (no child carries the same text).
  const deepest = (text, minLeft) => Array.from(document.querySelectorAll('*')).filter((e) => e.getBoundingClientRect().left >= minLeft && e.textContent.trim() === text && !Array.from(e.children).some((c) => c.textContent.trim() === text)).pop();
`;

// Contrast of a button's text against the colour it actually sits on (opacity and translucent backgrounds composited).
const ctrScript = (text: string) => String.raw`(() => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const btn = Array.from(document.querySelectorAll('button')).find((b) => b.getBoundingClientRect().left >= 340 && b.textContent.trim() === ${JSON.stringify(text)});
  if (!btn) return { ok: false, why: 'button absent: ' + ${JSON.stringify(text)} };
  const measure = () => {
    let opacity = 1; const layers = []; let e = btn;
    while (e) { const cs = getComputedStyle(e); opacity *= parseFloat(cs.opacity); const c = parse(cs.backgroundColor); if (c && c.a > 0) layers.push(c); if (c && c.a >= 1) break; e = e.parentElement; }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    const fg0 = parse(getComputedStyle(btn).color);
    const fg = over({ r: fg0.r, g: fg0.g, b: fg0.b, a: fg0.a * opacity }, bg);
    const l1 = lum(fg), l2 = lum(bg);
    return { ratio: Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100, fg: [Math.round(fg.r), Math.round(fg.g), Math.round(fg.b)], bg: [Math.round(bg.r), Math.round(bg.g), Math.round(bg.b)], opacity: Math.round(opacity * 100) / 100 };
  };
  const actualDisabled = btn.disabled;
  const actual = measure();
  btn.disabled = true;
  const forced = measure();
  btn.disabled = actualDisabled;
  return { ok: true, actualDisabled, actualRatio: actual.ratio, disabledRatio: forced.ratio, fg: forced.fg, bg: forced.bg, opacity: forced.opacity };
})()`;
const MEASURE = {
  gen: String.raw`(() => {
    ${HELPERS}
    const cb = document.querySelector('input[type=checkbox]');
    const label = cb && cb.closest('label') ? Array.from(cb.closest('label').querySelectorAll('span')).find((e) => e.textContent.trim() === 'Share anonymous numbers') : null;
    if (!label || !cb) return { ok: false, why: 'label or checkbox absent' };
    const lb = box(label), cbox = box(cb);
    return { ok: true, labelCy: Math.round(lb.cy), checkboxCy: Math.round(cbox.cy), offsetPx: Math.round(Math.abs(lb.cy - cbox.cy) * 10) / 10 };
  })()`,
  app: String.raw`(() => {
    ${HELPERS}
    const row = findText('label, span, div', 'High contrast');
    const heading = findText('h2, h3, h4, strong, span, div', 'Palette files');
    if (!row || !heading) return { ok: false, why: 'row or heading absent' };
    const rowEl = row.closest('label, .setting-row, div') || row;
    const rb = box(rowEl), hb = box(heading);
    return { ok: true, gapPx: Math.round((hb.t - rb.b) * 10) / 10, rowBottom: Math.round(rb.b), headingTop: Math.round(hb.t) };
  })()`,
  prof: String.raw`(() => {
    ${HELPERS}
    const signOut = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Sign out' && b.getBoundingClientRect().left >= 340);
    const change = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Change password' && b.getBoundingClientRect().left >= 340);
    const current = deepest('Current password', 340);
    const email = Array.from(document.querySelectorAll('*')).filter((e) => e.getBoundingClientRect().left >= 340 && e.children.length === 0 && e.textContent.includes('owner@example.test')).pop();
    if (!signOut || !change || !current || !email) return { ok: false, why: 'sign out, change password, label or email absent' };
    const so = box(signOut), cp = box(change), cur = box(current), em = box(email);
    return {
      ok: true,
      signOutTopMinusChangeTopPx: Math.round(so.t - cp.t),
      emailToLabelGapPx: Math.round((cur.t - em.b) * 10) / 10,
    };
  })()`,
  bill: String.raw`(() => {
    ${HELPERS}
    const caption = Array.from(document.querySelectorAll('p')).find((e) => e.getBoundingClientRect().left >= 340 && e.textContent.trim() === 'Server credits');
    if (!caption || !caption.previousElementSibling) return { ok: false, why: 'caption or card absent' };
    const cardb = box(caption.previousElementSibling), capb = box(caption);
    return { ok: true, cardBottomToCaptionPx: Math.round((capb.t - cardb.b) * 10) / 10 };
  })()`,
  pers: String.raw`(() => {
    ${HELPERS}
    const labelStarting = (t) => Array.from(document.querySelectorAll('label')).find((e) => e.getBoundingClientRect().left >= 340 && e.textContent.trim().startsWith(t));
    const rs = labelStarting('Response style');
    const shared = labelStarting('Shared server instructions');
    if (!rs || !shared) return { ok: false, why: 'labels absent' };
    const card = rs.closest('.settings-group');
    const sel = rs.querySelector('select');
    if (!card || !sel) return { ok: false, why: 'card or select absent' };
    const cardb = box(card), rsb = box(rs), selb = box(sel), shb = box(shared);
    return {
      ok: true,
      cardTopToFirstLabelPx: Math.round((rsb.t - cardb.t) * 10) / 10,
      selectToSharedLabelPx: Math.round((shb.t - selb.b) * 10) / 10,
    };
  })()`,
  agent: String.raw`(() => {
    ${HELPERS}
    const cbs = Array.from(document.querySelectorAll('input[type=checkbox]')).filter((c) => c.getBoundingClientRect().left >= 340);
    if (cbs.length < 2) return { ok: false, why: 'checkboxes absent' };
    const align = cbs.map((cb) => {
      const label = cb.closest('label');
      const tn = Array.from(label.childNodes).find((n) => n.nodeType === 3 && n.textContent.trim());
      const r = document.createRange(); r.selectNodeContents(tn);
      const rb = r.getBoundingClientRect(), cbb = box(cb);
      return Math.round(Math.abs(cbb.cy - (rb.top + rb.bottom) / 2) * 10) / 10;
    });
    const steer = cbs[1].closest('label');
    const next = steer.nextElementSibling;
    if (!next) return { ok: false, why: 'element after steering label absent' };
    return { ok: true, checkboxTextOffsetsPx: align, steerToNextPx: Math.round((box(next).t - box(steer).b) * 10) / 10 };
  })()`,
  mem: String.raw`(() => {
    ${HELPERS}
    const main = (e) => e.getBoundingClientRect().left >= 340;
    const refresh = Array.from(document.querySelectorAll('button')).find((b) => main(b) && b.textContent.trim() === 'Refresh pending proposals');
    const fieldset = Array.from(document.querySelectorAll('fieldset')).find((f) => main(f));
    const h3 = Array.from(document.querySelectorAll('h3')).find((h) => main(h) && h.textContent.trim().length > 0 && fieldset && (h.parentElement === fieldset.parentElement));
    if (!refresh || !fieldset || !h3) return { ok: false, why: 'refresh, fieldset or heading absent' };
    const card = refresh.closest('section') || refresh.parentElement;
    const rb = box(refresh), fb = box(fieldset), hb = box(h3), cb = box(card);
    return {
      ok: true,
      fieldsetLeftMinusHeadingLeftPx: Math.round((fb.l - hb.l) * 10) / 10,
      refreshBottomToCardBottomPx: Math.round((cb.b - rb.b) * 10) / 10,
    };
  })()`,
  bact: String.raw`(() => {
    ${HELPERS}
    const main = (e) => e.getBoundingClientRect().left >= 340;
    const used = Array.from(document.querySelectorAll('button')).find((b) => main(b) && b.textContent.trim() === 'Used');
    const added = Array.from(document.querySelectorAll('button')).find((b) => main(b) && b.textContent.trim() === 'Added');
    const empty = Array.from(document.querySelectorAll('*')).find((e) => main(e) && e.children.length === 0 && e.textContent.trim() === 'Coming soon · No billing activity is available.');
    if (!used || !added || !empty) return { ok: false, why: 'filter buttons or empty line absent' };
    const filterRow = used.parentElement;
    let scrollerEl = filterRow; while (scrollerEl && !/(auto|scroll)/.test(getComputedStyle(scrollerEl).overflowY)) scrollerEl = scrollerEl.parentElement;
    if (scrollerEl) scrollerEl.scrollTop = scrollerEl.scrollHeight;
    const fb = box(filterRow);
    const reasons = Array.from(document.querySelectorAll('p, span, div')).filter((e) => main(e) && e.children.length === 0 && e.textContent.trim().startsWith('Coming with the credit and licence store') && box(e).t > fb.b - 1);
    const reason = reasons[0];
    if (!reason) return { ok: false, why: 'reason line absent' };
    const card = empty.closest('div');
    const visBottom = scrollerEl ? box(scrollerEl).b : window.innerHeight;
    const cardb = box(card);
    return {
      ok: true,
      filterRowToReasonPx: Math.round((box(reason).t - fb.b) * 10) / 10,
      cardBottomToVisibleBottomPx: Math.round((visBottom - cardb.b) * 10) / 10,
    };
  })()`,
  agb: String.raw`(() => {
    ${HELPERS}
    const main = (e) => e.getBoundingClientRect().left >= 340;
    const last = Array.from(document.querySelectorAll('*')).filter((e) => main(e) && e.children.length === 0 && e.textContent.trim().startsWith('Applied only to newly created agents')).pop();
    if (!last) return { ok: false, why: 'last line absent' };
    let card = last; while (card && !(parseFloat(getComputedStyle(card).borderBottomWidth) > 0 && card.getBoundingClientRect().width >= 800)) card = card.parentElement;
    if (!card) return { ok: false, why: 'bordered card absent' };
    return { ok: true, lastLineToCardBottomPx: Math.round((box(card).b - box(last).b) * 10) / 10, cardBorderBottomPx: parseFloat(getComputedStyle(card).borderBottomWidth) };
  })()`,
  pdev: String.raw`(() => {
    ${HELPERS}
    const heading = Array.from(document.querySelectorAll('h2, h3, h4')).find((h) => h.getBoundingClientRect().left >= 340 && h.textContent.trim() === 'Your devices and sessions');
    const card = document.querySelector('.account-group');
    if (!heading || !card) return { ok: false, why: 'heading or account card absent' };
    return { ok: true, cardBottomToHeadingPx: Math.round((box(heading).t - box(card).b) * 10) / 10 };
  })()`,
  audit: String.raw`(() => {
    ${HELPERS}
    const sec = document.querySelector('section.ownership');
    if (!sec) return { ok: false, why: 'audit section absent' };
    const h2 = sec.querySelector('h2');
    const refresh = Array.from(sec.querySelectorAll('button')).find((b) => b.textContent.trim().startsWith('Refresh'));
    const recent = Array.from(sec.querySelectorAll('h3')).find((h) => h.textContent.trim() === 'Recent audit records');
    if (!h2 || !refresh || !recent) return { ok: false, why: 'heading, refresh or recent heading absent' };
    const next = recent.nextElementSibling;
    const emptyLine = next && next.tagName === 'P' ? next.textContent.trim() : null;
    return {
      ok: true,
      headingToRefreshPx: Math.round((box(refresh).t - box(h2).b) * 10) / 10,
      emptyLineUnderRecent: emptyLine,
    };
  })()`,
  rdp: String.raw`(() => {
    ${HELPERS}
    const sec = document.querySelector('.local-settings-preview');
    if (!sec) return { ok: false, why: 'remote desktop section absent' };
    const label = sec.querySelector('label');
    const input = sec.querySelector('input');
    const buttons = Array.from(sec.querySelectorAll('button'));
    if (!label || !input || buttons.length < 1) return { ok: false, why: 'label, input or buttons absent' };
    const rowTop = Math.min(...buttons.map((b) => box(b).t));
    const tn = Array.from(label.childNodes).find((n) => n.nodeType === 3 && n.textContent.trim());
    const r = document.createRange(); r.selectNodeContents(tn);
    return {
      ok: true,
      labelToFieldPx: Math.round((box(input).t - r.getBoundingClientRect().bottom) * 10) / 10,
      fieldToButtonRowPx: Math.round((rowTop - box(input).b) * 10) / 10,
    };
  })()`,
  exp: String.raw`(() => {
    ${HELPERS}
    const cbs = Array.from(document.querySelectorAll('input[type=checkbox]')).filter((c) => c.getBoundingClientRect().left >= 340);
    if (cbs.length < 2) return { ok: false, why: 'checkboxes absent' };
    const offsets = cbs.map((cb) => {
      const label = cb.closest('label');
      const tn = Array.from(label.childNodes).find((n) => n.nodeType === 3 && n.textContent.trim());
      const r = document.createRange(); r.selectNodeContents(tn);
      const rb = r.getBoundingClientRect(), cbb = box(cb);
      return Math.round(Math.abs(cbb.cy - (rb.top + rb.bottom) / 2) * 10) / 10;
    });
    return { ok: true, checkboxTextOffsetsPx: offsets };
  })()`,
  prov: String.raw`(() => {
    ${HELPERS}
    const main = (e) => e.getBoundingClientRect().left >= 340;
    const chip = deepest('Command providers & accounts', 340);
    const heading = deepest('Providers', 340);
    const save = Array.from(document.querySelectorAll('button')).find((b) => main(b) && b.textContent.trim() === 'Save provider');
    const note = deepest('New agents start with this provider.', 340);
    if (!chip || !heading || !save || !note) return { ok: false, why: 'chip, heading, save or note absent' };
    let card = note;
    while (card && card.getBoundingClientRect().width < 800) card = card.parentElement;
    const select = Array.from(document.querySelectorAll('select')).find((s) => main(s));
    if (!select) return { ok: false, why: 'default provider select absent' };
    const sb = box(save), selb = box(select), cardb = box(card), hb = box(heading), cb = box(chip);
    return {
      ok: true,
      chipToHeadingGapPx: Math.round((hb.t - cb.b) * 10) / 10,
      saveCentreOffsetFromSelectPx: Math.round(Math.abs(sb.cy - selb.cy) * 10) / 10,
      saveCentreBelowSelectPx: Math.round(Math.max(0, sb.cy - selb.b) * 10) / 10,
      saveBottomMinusSelectBottomPx: Math.round((sb.b - selb.b) * 10) / 10,
      saveInsetFromCardRightPx: Math.round(cardb.r - sb.r),
    };
  })()`,
};

const browser = await chromium.launch(await chromiumOptions());
let failures = 0;
const report = (id: string, pass: boolean, detail: string) => {
  if (!pass) failures++;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id}: ${detail}`);
};
try {
  const s = await openSeededThread(browser, { width: 1440, height: 900 }, { replyWait: 4000 });
  const page: Page = s.page;
  try {
    await page.getByRole('button', { name: /^Settings$/ }).first().click();
    await page.waitForTimeout(800);
    // Clicks a settings-nav item (the column left of the content, not the app rail or the content pane).
    const go = async (name: string) => {
      const clicked = await page.evaluate((label) => {
        const hit = Array.from(document.querySelectorAll('button')).find((b) => {
          const r = b.getBoundingClientRect();
          return b.textContent.trim() === label && r.left >= 60 && r.right <= 340 && r.width > 0;
        });
        if (!hit) return false;
        hit.click();
        return true;
      }, name);
      if (!clicked) throw new Error('settings nav item not found: ' + name);
      await page.waitForTimeout(700);
    };
    if (ids.length === 0 || ids.includes('gen')) {
      const m = (await page.evaluate(MEASURE.gen)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-gen-${tag}.png` });
      report('gen', m.ok && m.offsetPx <= 1, JSON.stringify(m) + ' (limit 1px centre offset)');
    }
    if (ids.length === 0 || ids.includes('app')) {
      await go('Appearance');
      const m = (await page.evaluate(MEASURE.app)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-app-${tag}.png` });
      report('app', m.ok && m.gapPx >= 16, JSON.stringify(m) + ' (need gap >= 16px)');
    }
    if (ids.length === 0 || ids.includes('prof')) {
      await go('Profile');
      const m = (await page.evaluate(MEASURE.prof)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-prof-${tag}.png` });
      report('prof', m.ok && Math.abs(m.signOutTopMinusChangeTopPx) <= 2 && m.emailToLabelGapPx >= 8, JSON.stringify(m) + ' (need Sign out on the Change password row (<= 2px) and label gap >= 8px)');
    }
    if (ids.includes('pers')) {
      await go('Local server settings');
      await go('Personality');
      const m = (await page.evaluate(MEASURE.pers)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-pers-${tag}.png` });
      report('pers', m.ok && m.cardTopToFirstLabelPx >= 12 && m.selectToSharedLabelPx >= 12, JSON.stringify(m) + ' (need card-top to first label >= 12px and select to next label >= 12px)');
    }
    if (ids.includes('agent')) {
      await go('Local server settings');
      await go('Agent defaults');
      const m = (await page.evaluate(MEASURE.agent)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-agent-${tag}.png` });
      report('agent', m.ok && m.checkboxTextOffsetsPx.every((o: number) => o <= 2) && m.steerToNextPx >= 12, JSON.stringify(m) + ' (need each checkbox centre within 2px of its text centre, and steering label to next element >= 12px)');
    }
    if (ids.includes('mem')) {
      await go('Local server settings');
      await go('Memory');
      const m = (await page.evaluate(MEASURE.mem)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-mem-${tag}.png` });
      report('mem', m.ok && Math.abs(m.fieldsetLeftMinusHeadingLeftPx) <= 1 && m.refreshBottomToCardBottomPx >= 12, JSON.stringify(m) + ' (need fieldset left within 1px of the heading column, and Refresh bottom >= 12px above the card bottom)');
    }
    if (ids.includes('bact')) {
      await go('Billing');
      const m = (await page.evaluate(MEASURE.bact)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-bact-${tag}.png` });
      report('bact', m.ok && m.filterRowToReasonPx >= 12 && m.cardBottomToVisibleBottomPx >= 0, JSON.stringify(m) + ' (need filter row to reason line >= 12px and card bottom inside the visible area)');
    }
    const ctrMode = async (id: string, nav: string[], text: string) => {
      if (!ids.includes(id)) return;
      for (const n of nav) await go(n);
      const m = (await page.evaluate(ctrScript(text))) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-${id}-${tag}.png` });
      report(id, m.ok && m.disabledRatio >= 4.5 && (m.actualDisabled || m.actualRatio >= 4.5), JSON.stringify(m) + ' (need disabled-state text contrast >= 4.5:1; the enabled state too when enabled)');
    };
    await ctrMode('sp', ['Local server settings', 'Personality'], 'Save Personality');
    await ctrMode('sad', ['Agent defaults'], 'Save Agent defaults');
    await ctrMode('am', ['Memory'], 'Add memory');
    await ctrMode('cr', ['Local server settings', 'Routines'], 'Create Routine');
    if (ids.includes('agb')) {
      await go('Local server settings');
      await go('Agent defaults');
      const m = (await page.evaluate(MEASURE.agb)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-agb-${tag}.png` });
      report('agb', m.ok && m.lastLineToCardBottomPx >= 12, JSON.stringify(m) + ' (need last line to card bottom >= 12px)');
    }
    if (ids.includes('pdev')) {
      await go('Profile');
      const m = (await page.evaluate(MEASURE.pdev)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-pdev-${tag}.png` });
      report('pdev', m.ok && m.cardBottomToHeadingPx >= 16, JSON.stringify(m) + ' (need Account card bottom to devices heading >= 16px)');
    }
    if (ids.includes('audit')) {
      await go('Local server settings');
      await go('Audit log');
      const m = (await page.evaluate(MEASURE.audit)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-audit-${tag}.png` });
      report('audit', m.ok && m.headingToRefreshPx >= 12 && !!m.emptyLineUnderRecent, JSON.stringify(m) + ' (need Refresh 12px below the Audit log heading, and an empty-state line under Recent audit records)');
    }
    const goOpt = async (name: string) => {
      const present = await page.evaluate((label) => Array.from(document.querySelectorAll('button')).some((b) => {
        const r = b.getBoundingClientRect();
        return b.textContent.trim() === label && r.left >= 60 && r.right <= 340 && r.width > 0;
      }), name);
      if (present) await go(name);
    };
    if (ids.includes('rdp')) {
      await goOpt('Local server settings');
      await go('Remote desktop');
      const m = (await page.evaluate(MEASURE.rdp)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-rdp-${tag}.png` });
      report('rdp', m.ok && m.labelToFieldPx >= 12 && m.fieldToButtonRowPx >= 12, JSON.stringify(m) + ' (need label to field >= 12px and field to the button row >= 12px)');
    }
    if (ids.includes('exp')) {
      await goOpt('Local server settings');
      await go('Experimental');
      const m = (await page.evaluate(MEASURE.exp)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-exp-${tag}.png` });
      report('exp', m.ok && m.checkboxTextOffsetsPx.every((o: number) => o <= 2), JSON.stringify(m) + ' (need each checkbox centre within 2px of its text centre)');
    }
    if (ids.includes('bill')) {
      await go('Billing');
      const m = (await page.evaluate(MEASURE.bill)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-bill-${tag}.png` });
      report('bill', m.ok && m.cardBottomToCaptionPx >= 12, JSON.stringify(m) + ' (need card-to-caption gap >= 12px)');
    }
    if (ids.length === 0 || ids.includes('prov')) {
      await go('Local server settings');
      await go('Providers');
      const m = (await page.evaluate(MEASURE.prov)) as any;
      await page.screenshot({ path: `artifacts/r19-21/screens/by-eye-prov-${tag}.png` });
      report('prov', m.ok && m.chipToHeadingGapPx >= 8 && Math.abs(m.saveBottomMinusSelectBottomPx) <= 1 && m.saveInsetFromCardRightPx >= 16, JSON.stringify(m) + ' (need chip gap >= 8px, Save bottom on the select bottom edge (<= 1px), Save inset >= 16px)');
    }
  } finally {
    await s.stop();
  }
} finally {
  await browser.close();
}
console.log(failures ? `FAIL by-eye probes: ${failures}` : 'PASS by-eye probes');
process.exitCode = failures ? 1 : 0;
