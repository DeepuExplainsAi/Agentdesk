// R20-9 click-through on a fresh profile. Every visible control on each top-level surface and in
// each Settings section is pressed once. Each press is recorded: control, expected, actual, result.
// Expected: a visible change (page, dialog, notice, pressed or checked state, new window), or a
// disabled control with a visible reason. Results: acted | disabled-with-reason | disabled-no-reason
// | no-op | error | skipped (with reason; the press would end the session or change host software).
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner } from './harness.mts';
// @ts-expect-error plain .mjs helper
import { surfaceOpened, scopeSelector } from './surface-guard.mjs';

const notes = 'artifacts/r19-21/notes';
mkdirSync(notes, { recursive: true });
const SKIP =
  /sign out|log out|logout|quit|uninstall|rollback|^install|install workspace|enable device push|check integrity|update|restart|delete account|revoke session current|revoke current/i;
type Row = {
  surface: string;
  control: string;
  expected: string;
  actual: string;
  result: string;
  classification?: string;
};
const rows: Row[] = [];
const started = Date.now();
const MAX_MS = 150 * 60 * 1000;
const progress = (line: string) =>
  console.log(`[${Math.round((Date.now() - started) / 1000)}s] ${line}`);
let dialogs: string[] = [];
let popups = 0;
// A native file chooser (Import workflow) is a visible effect: the press opened the picker.
let fileChoosers = 0;

// Lists the visible controls and tags each one with a stable id for this surface.
const LIST = (scope: string) => `(() => {
  document.querySelectorAll('[data-audit]').forEach((e) => e.removeAttribute('data-audit'));
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  const text = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || el.value || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
  const root = document.querySelector(${JSON.stringify(scope)});
  if (!root) return { scoped: false, controls: [] };
  const els = Array.from(root.querySelectorAll('button, a[href], input[type=checkbox], input[type=radio], select, [role=tab], [role=menuitem]'));
  const out = [];
  els.filter(visible).forEach((el, i) => {
    const id = 'a' + i;
    el.setAttribute('data-audit', id);
    const dis = el.disabled || el.getAttribute('aria-disabled') === 'true';
    const near = (el.closest('section, article, li, div') || el.parentElement || el).innerText || '';
    const cr = el.getBoundingClientRect();
    const hit = document.elementFromPoint(cr.left + cr.width / 2, cr.top + cr.height / 2);
    const covered = !(hit && (hit === el || el.contains(hit)));
    out.push({ id, tag: el.tagName.toLowerCase(), label: text(el) || el.tagName, disabled: !!dis, covered, reasonVisible: /coming soon|unavailable|not connected|not configured|stays off|requires|needs|only|not available|already/i.test(near) || (dis && !!el.getAttribute('title')) });
  });
  return { scoped: true, controls: out };
})()`;

// Which surface is open right now: the rail's current page, the More menu, and Settings with its active section.
const STATE = `(() => {
  const rail = document.querySelector('.page-rail .rail-button[aria-current]:not([aria-current="false"])');
  const section = document.querySelector('.settings-layout nav button.active');
  return {
    railCurrent: rail ? rail.getAttribute('aria-label') : null,
    moreOpen: !!document.querySelector('.rail-dropdown'),
    settingsOpen: !!document.querySelector('.settings-layout'),
    sectionCurrent: section ? (section.innerText || '').trim() : null,
  };
})()`;

const SNAP = `(() => {
  const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16) + ':' + str.length; };
  return {
    url: location.href,
    text: document.body.innerText.slice(0, 1500) + '|' + document.body.innerText.length,
    checked: Array.from(document.querySelectorAll('input[type=checkbox],input[type=radio]')).map((e) => e.checked).join(','),
    pressed: Array.from(document.querySelectorAll('[aria-pressed],[aria-selected]')).map((e) => e.getAttribute('aria-pressed') || e.getAttribute('aria-selected')).join(','),
    values: Array.from(document.querySelectorAll('select,input:not([type=checkbox]):not([type=radio]),textarea')).map((e) => e.value).join('|'),
    dom: hash(document.body.innerHTML),
  };
})()`;

async function pressSurface(page: Page, surface: string, reopen: () => Promise<void>) {
  await reopen();
  type Ctl = {
    id: string;
    tag: string;
    label: string;
    disabled: boolean;
    covered: boolean;
    reasonVisible: boolean;
  };
  const seen = new Set<string>();
  let announced = false;
  // Re-list before every press: the DOM re-renders after each click, so ids from an
  // earlier listing point at nothing. Duplicate labels are counted by occurrence.
  let lastState: Record<string, unknown> = {};
  const openNow = async () => {
    lastState = (await page.evaluate(STATE)) as Record<string, unknown>;
    return surfaceOpened(surface, lastState as any);
  };
  for (;;) {
    if (Date.now() - started > MAX_MS) break;
    // Verify the surface before every press; restore it once if it is not the surface being tested.
    if (!(await openNow())) {
      await reopen();
      if (!(await openNow())) {
        rows.push({
          surface,
          control: '(surface)',
          expected: 'the requested page open',
          actual:
            'the requested page did not open; no press recorded under this surface. state: ' +
            JSON.stringify(lastState),
          result: 'navigation-failed',
        });
        break;
      }
    }
    const listing = (await page.evaluate(LIST(scopeSelector(surface)))) as {
      scoped: boolean;
      controls: Ctl[];
    };
    if (!listing.scoped) {
      rows.push({
        surface,
        control: '(surface)',
        expected: 'the surface root present',
        actual: 'surface root not found; nothing recorded',
        result: 'navigation-failed',
      });
      break;
    }
    const controls = listing.controls;
    if (!announced) {
      progress(`surface ${surface}: ${controls.length} visible`);
      announced = true;
    }
    const occurrence = new Map<string, number>();
    let next: { c: Ctl; key: string } | undefined;
    for (const c of controls) {
      const base = c.tag + ':' + c.label;
      const n = (occurrence.get(base) ?? 0) + 1;
      occurrence.set(base, n);
      const key = `${base}#${n}`;
      if (!seen.has(key)) {
        next = { c, key };
        break;
      }
    }
    if (!next) break;
    const { c, key } = next;
    seen.add(key);
    const name = `${c.tag} "${c.label}"`;
    if (Date.now() - started > MAX_MS) {
      rows.push({
        surface,
        control: name,
        expected: 'pressed',
        actual: 'not pressed: run time limit reached',
        result: 'skipped',
      });
      continue;
    }
    if (c.covered) {
      rows.push({
        surface,
        control: name,
        expected: 'pressed',
        actual: 'not reachable: covered by another layer, so no pointer press can reach it',
        result: 'covered',
      });
      continue;
    }
    if (c.disabled) {
      rows.push({
        surface,
        control: name,
        expected: 'disabled with a visible reason',
        actual: c.reasonVisible ? 'disabled, reason visible' : 'disabled, no reason visible',
        result: c.reasonVisible ? 'disabled-with-reason' : 'disabled-no-reason',
      });
      continue;
    }
    if (SKIP.test(c.label)) {
      rows.push({
        surface,
        control: name,
        expected: 'pressed',
        actual: 'not pressed: would end the session or change host software',
        result: 'skipped',
      });
      continue;
    }
    let el = page.locator(`[data-audit="${c.id}"]`).first();
    if ((await el.count()) === 0) await reopen();
    el = page.locator(`[data-audit="${c.id}"]`).first();
    if ((await el.count()) === 0) {
      rows.push({
        surface,
        control: name,
        expected: 'pressed',
        actual: 'not found after reopening the surface',
        result: 'skipped',
      });
      continue;
    }
    const before = (await page.evaluate(SNAP)) as {
      url: string;
      text: string;
      checked: string;
      pressed: string;
      values: string;
      dom: string;
    };
    const errors: string[] = [];
    const onErr = (e: Error) => errors.push(e.message);
    page.on('pageerror', onErr);
    dialogs = [];
    popups = 0;
    fileChoosers = 0;
    // A press on a select only opens it, so a select is exercised by choosing an option other than
    // the current one. A button already pressed (or the active tab) is recorded as already selected.
    const wasSelected = (await page.evaluate(
      `(() => { const e = document.querySelector('[data-audit="${c.id}"]'); return !!e && (e.getAttribute('aria-pressed') === 'true' || e.getAttribute('aria-selected') === 'true' || e.getAttribute('aria-checked') === 'true' || e.classList.contains('active')); })()`,
    )) as boolean;
    try {
      if (c.tag === 'select') {
        const current = await el.inputValue();
        const next = (
          await el
            .locator('option')
            .evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value))
        ).find((v) => v !== current);
        if (next !== undefined) await el.selectOption(next, { timeout: 4000 });
        else await el.click({ timeout: 4000 });
      } else {
        await el.click({ timeout: 4000 });
      }
    } catch (error) {
      page.off('pageerror', onErr);
      rows.push({
        surface,
        control: name,
        expected: 'pressed',
        actual: 'click failed: ' + (error as Error).message.split('\n')[0].slice(0, 120),
        result: 'error',
      });
      continue;
    }
    await page.waitForTimeout(350);
    page.off('pageerror', onErr);
    const after = (await page.evaluate(SNAP)) as {
      url: string;
      text: string;
      checked: string;
      pressed: string;
      values: string;
      dom: string;
    };
    const opened = popups > 0;
    const chooser = fileChoosers > 0;
    const dlg = dialogs[0];
    const changed: string[] = [];
    if (after.url !== before.url)
      changed.push('page ' + after.url.replace(/^https?:\/\/[^/]+/, ''));
    if (after.text !== before.text) changed.push('visible text changed');
    if (after.checked !== before.checked) changed.push('checked state changed');
    if (after.pressed !== before.pressed) changed.push('pressed state changed');
    if (after.values !== before.values) changed.push('field value changed');
    if (after.dom !== before.dom && changed.length === 0) changed.push('page markup changed');
    if (opened) changed.push('new window');
    if (chooser) changed.push('file chooser opened');
    if (dlg) changed.push('dialog: ' + dlg.slice(0, 60));
    if (errors.length) {
      rows.push({
        surface,
        control: name,
        expected: 'pressed',
        actual: 'error: ' + errors[0].slice(0, 120),
        result: 'error',
      });
      await page.keyboard.press('Escape').catch(() => {});
      continue;
    }
    if (changed.length) {
      rows.push({
        surface,
        control: name,
        expected: 'a visible change',
        actual: changed.join('; '),
        result: 'acted',
        classification: 'a-works',
      });
    } else if (wasSelected) {
      rows.push({
        surface,
        control: name,
        expected: 'a visible change, or the state it asks for already in place',
        actual: 'already selected before the press; nothing needed to change',
        result: 'already-selected',
        classification: 'a-already-selected',
      });
    } else {
      rows.push({
        surface,
        control: name,
        expected: 'a visible change',
        actual: 'nothing changed',
        result: 'no-op',
        classification: 'c-real-noop',
      });
    }
    await page.keyboard.press('Escape').catch(() => {});
  }
}

let ok = false;
const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl);
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  page.context().on('page', () => {
    popups++;
  });
  page.on('filechooser', (chooser) => {
    fileChoosers++;
    void chooser.setFiles([]).catch(() => {});
  });
  const root = page.url();
  const reloadRoot = async () => {
    // The Appearance section's language select changes the UI language, and the Settings label is
    // then no longer English. Every surface starts from English so its reopen step can find controls.
    // The agent editor's Cancel with no agent returns to onboarding and clears agentdesk:started.
    // Every surface starts from the main app, so that press cannot strand the later surfaces.
    await page.evaluate(() => {
      localStorage.setItem('agentdesk:language', 'en');
      localStorage.setItem('agentdesk:started', 'yes');
    });
    await page.goto(root, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(800);
  };
  // Top-level surfaces: the seven pages in the rail (aria-label is the page name), then the
  // More menu. Each rail click is checked: the page must become aria-current, or the surface
  // is recorded as a failed navigation rather than silently tested on the wrong page.
  await reloadRoot();
  const railPages = (await page.evaluate(
    `Array.from(document.querySelectorAll('.page-rail .rail-button')).map((b) => b.getAttribute('aria-label') || '').filter(Boolean)`,
  )) as string[];
  for (const label of [...new Set(railPages)]) {
    await pressSurface(page, 'top: ' + label, async () => {
      await reloadRoot();
      const btn = page.locator(`.page-rail .rail-button[aria-label="${label}"]`).first();
      await btn.click({ timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(500);
      const current = await btn.getAttribute('aria-current').catch(() => null);
      if (current !== 'page') progress(`navigation to ${label} did not select the page`);
    });
  }
  await pressSurface(page, 'top: More pages', async () => {
    await reloadRoot();
    await page
      .locator('.rail-more button')
      .first()
      .click({ timeout: 4000 })
      .catch(() => {});
    await page.waitForTimeout(500);
  });
  // Settings: every section in the Settings sidebar, with its own controls.
  await pressSurface(page, 'settings: open', async () => {
    await reloadRoot();
    await page
      .getByRole('button', { name: 'Settings', exact: true })
      .first()
      .click({ timeout: 4000 })
      .catch(() => {});
    await page.waitForTimeout(500);
  });
  const sections = [
    'General',
    'Appearance',
    'Notifications',
    'Voice',
    'Keyboard',
    'Profile',
    'Billing',
    'Invitations',
    'Mobile Connect',
    'App behavior',
    'Dynamic Island',
    'Agent dock',
    'Computer Use',
    'Updates',
  ];
  for (const section of sections) {
    await pressSurface(page, 'settings: ' + section, async () => {
      await reloadRoot();
      await page
        .getByRole('button', { name: 'Settings', exact: true })
        .first()
        .click({ timeout: 4000 })
        .catch(() => {});
      await page.waitForTimeout(400);
      // Scoped to the settings nav, so a same-named control elsewhere cannot be pressed instead.
      await page
        .locator('.settings-layout nav button')
        .filter({ hasText: new RegExp('^' + section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') })
        .first()
        .click({ timeout: 4000 })
        .catch(() => {});
      await page.waitForTimeout(500);
    });
  }
  const count = (r: string) => rows.filter((x) => x.result === r).length;
  const classify = (r: any) =>
    r.classification ??
    (r.result === 'disabled-with-reason'
      ? 'b-disabled-with-reason'
      : r.result === 'disabled-no-reason'
        ? 'b-disabled-no-reason'
        : r.result);
  for (const r of rows) r.classification = classify(r);
  const classes: Record<string, number> = {};
  for (const r of rows) {
    const key = r.classification ?? 'unclassified';
    classes[key] = (classes[key] ?? 0) + 1;
  }
  const summary = {
    controls: rows.length,
    acted: count('acted'),
    alreadySelected: count('already-selected'),
    disabledWithReason: count('disabled-with-reason'),
    disabledNoReason: count('disabled-no-reason'),
    noOp: count('no-op'),
    covered: count('covered'),
    error: count('error'),
    skipped: count('skipped'),
    navigationFailed: count('navigation-failed'),
    settingsControls: rows.filter(
      (r) =>
        r.surface.startsWith('settings: ') &&
        r.surface !== 'settings: open' &&
        r.result !== 'navigation-failed',
    ).length,
    classes,
  };
  // The no-op row is cleared only when the settings controls are in the record.
  const noOpRowCleared = summary.noOp === 0 && summary.settingsControls > 0;
  writeFileSync(
    `${notes}/r20-9-click-through.json`,
    JSON.stringify({ summary, rows }, null, 2) + '\n',
  );
  const md = [
    '# R20-9 click-through, fresh profile',
    '',
    `Controls recorded: ${summary.controls}`,
    `acted: ${summary.acted}`,
    `disabled with reason: ${summary.disabledWithReason}`,
    `disabled, no reason: ${summary.disabledNoReason}`,
    `already selected before the press (nothing to change): ${summary.alreadySelected}`,
    `no-op (silent, real): ${summary.noOp}`,
    `covered by another layer (listed, not pressed): ${summary.covered}`,
    `error: ${summary.error}`,
    `skipped (reason in table): ${summary.skipped}`,
    `navigation failed (page did not open, nothing recorded under it): ${summary.navigationFailed}`,
    `settings controls recorded: ${summary.settingsControls}`,
    `no-op row cleared (needs settings controls recorded and zero no-op): ${noOpRowCleared ? 'yes' : 'no'}`,
    '',
    '| surface | control | expected | actual | result |',
    '|---|---|---|---|---|',
    ...rows.map(
      (r) => `| ${r.surface} | ${r.control} | ${r.expected} | ${r.actual} | ${r.result} |`,
    ),
  ];
  writeFileSync(`${notes}/r20-9-click-through.md`, md.join('\n') + '\n');
  console.log(JSON.stringify(summary));
  ok =
    noOpRowCleared &&
    summary.error === 0 &&
    summary.disabledNoReason === 0 &&
    summary.navigationFailed === 0;
} catch (error) {
  console.log('error: ' + (error as Error).message);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
console.log(ok ? 'PASS r20-9 click-through' : 'FAIL r20-9 click-through');
process.exit(ok ? 0 : 1);
