// Layout probes for the batch 24b by-eye defects. Each probe opens one Settings section in the
// built app (fresh owner, real layout), measures the named elements, and prints PASS or FAIL with
// the numbers. A probe never passes on a screenshot alone. Screenshots go to
// artifacts/r19-21/screens as layout-<id>-<tag>.png, where <tag> is the run label ("before", "after").
// Usage: npx tsx scripts/r19-21/layout-probes.mts <tag> [probe-id ...]
import { mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, openSettings } from './harness.mts';
import { planStacks } from './probe-plan.mts';
import { SCOPE_LABELS } from '../settings-coverage.mjs';

const tag = process.argv[2] || 'run';
const only = process.argv.slice(3);
const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });

type Probe = {
  id: string;
  scope: string;
  section: string;
  // Extra sections the probe visits, in the same scope as its own section unless given a scope.
  more?: [string, string][];
  // Visit every Settings page in both scopes (the 31 distinct pages of the sweep plan).
  all?: boolean;
  scale: number;
  // Returns null when the probe passes, or the failure detail.
  check: (page: Page) => Promise<string | null>;
};

// Opens a settings section from the settings nav, in the given scope (the scope button flips first).
async function openSection(page: Page, url: string, scope: string, section: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await openSettings(page);
  if (scope === SCOPE_LABELS[1]) {
    await page
      .getByRole('button', { name: SCOPE_LABELS[1], exact: true })
      .first()
      .click({ timeout: 15000 });
    await page.waitForTimeout(300);
  }
  await page
    .locator('nav[aria-label="Settings sections"]')
    .getByRole('button', { name: section, exact: true })
    .first()
    .click({ timeout: 15000 });
  await page.waitForTimeout(500);
}

const CONTRAST_JS = String.raw`(() => {
  // Effective label contrast of each visible labelled button in the pane: its text colour blended with
  // every ancestor opacity, against the nearest opaque background behind it.
  const parse = (c) => {
    const m = c.match(/[\d.]+/g) || [0, 0, 0, 1];
    const n = m.map(Number);
    return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 };
  };
  const lum = (c) => {
    const f = (v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const pane = document.querySelector('.settings-content');
  if (!pane) return 'settings content not found';
  const disabled = Array.from(pane.querySelectorAll('button')).filter(
    (b) => b.getBoundingClientRect().width > 0 && (b.textContent || '').trim().length > 0,
  );
  if (disabled.length === 0) return null;
  let worst = { ratio: 99, label: '' };
  for (const b of disabled) {
    let opacity = 1;
    let el = b;
    while (el) {
      opacity *= parseFloat(getComputedStyle(el).opacity) || 1;
      el = el.parentElement;
    }
    const fg = parse(getComputedStyle(b).color);
    let bgEl = b;
    let bg = { r: 0, g: 0, b: 0, a: 0 };
    while (bgEl) {
      const c = parse(getComputedStyle(bgEl).backgroundColor);
      if (c.a > 0) {
        bg = c;
        break;
      }
      bgEl = bgEl.parentElement;
    }
    const a = fg.a * opacity;
    const mix = (f, u) => a * f + (1 - a) * u;
    const text = { r: mix(fg.r, bg.r), g: mix(fg.g, bg.g), b: mix(fg.b, bg.b) };
    const l1 = lum(text);
    const l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    if (ratio < worst.ratio) worst = { ratio, label: (b.textContent || '').trim().slice(0, 40) };
  }
  return worst.ratio >= 3
    ? null
    : 'faintest label "' + worst.label + '" ratio ' + worst.ratio.toFixed(2) + ', need 3.00';
})()`;

const HEADING_GAP_JS = String.raw`(() => {
  // Each heading inside the ownership panel needs at least 8px between it and the element above.
  const pane = document.querySelector('.settings-content');
  if (!pane) return 'settings content not found';
  const heads = Array.from(pane.querySelectorAll('.ownership h2, .ownership h3'));
  const tight = [];
  for (const h of heads) {
    const prev = h.previousElementSibling;
    if (!prev) continue;
    const gap = h.getBoundingClientRect().top - prev.getBoundingClientRect().bottom;
    if (gap < 8) tight.push((h.textContent || '').trim().slice(0, 30) + ' gap ' + Math.round(gap) + 'px');
  }
  return tight.length ? tight.join('; ') : null;
})()`;

const YOUR = SCOPE_LABELS[0];
const LOCAL = SCOPE_LABELS[1];
const YOUR_PAGES = ['General', 'Appearance', 'Notifications', 'Voice', 'Keyboard', 'Profile', 'Billing', 'Invitations', 'Mobile Connect', 'App behavior', 'Dynamic Island', 'Agent dock', 'Computer Use', 'Updates'];
const LOCAL_PAGES = ['General', 'Providers', 'Personality', 'Agent defaults', 'Memory', 'Vault', 'Browser profiles', 'Routines', 'Sites', 'Members', 'Permissions', 'Audit log', 'Storage', 'Remote desktop', 'Import', 'Transfer', 'Experimental'];
const SETTINGS_PAGES: [string, string][] = [
  ...YOUR_PAGES.map((n): [string, string] => [YOUR, n]),
  ...LOCAL_PAGES.map((n): [string, string] => [LOCAL, n]),
];

const SETTINGS_HEADING_GAP_JS = String.raw`(() => {
  // Every heading in a Settings pane needs at least 8px between it and the element above it.
  const pane = document.querySelector('.settings-content');
  if (!pane) return 'settings content not found';
  const tight = [];
  for (const h of Array.from(pane.querySelectorAll('h2, h3'))) {
    const prev = h.previousElementSibling;
    if (!prev) continue;
    const gap = h.getBoundingClientRect().top - prev.getBoundingClientRect().bottom;
    if (gap < 8) tight.push((h.textContent || '').trim().slice(0, 30) + ' gap ' + Math.round(gap) + 'px');
  }
  return tight.length ? tight.join('; ') : null;
})()`;

const REASON_CONTRAST_JS = CONTRAST_JS.replace("pane.querySelectorAll('button')", "pane.querySelectorAll('.soon-reason')");

const probes: Probe[] = [
  {
    id: 'billing-activity-header',
    scope: SCOPE_LABELS[0],
    section: 'Billing',
    scale: 1,
    check: async (page) =>
      page.evaluate(() => {
        const pane = document.querySelector('.settings-content');
        const heading = document.querySelector('.billing-preview .preview-heading');
        if (!pane || !heading) return 'billing heading not found';
        pane.scrollTop = pane.scrollHeight;
        const seg = heading.querySelector('.segment');
        const reason = heading.querySelector('.soon-reason');
        if (!seg || !reason) return 'segment or reason not found';
        const p = pane.getBoundingClientRect();
        const s = seg.getBoundingClientRect();
        const r = reason.getBoundingClientRect();
        const problems: string[] = [];
        if (r.right > p.right + 1)
          problems.push(`reason right ${Math.round(r.right)} past pane ${Math.round(p.right)}`);
        if (r.top < s.bottom - 1)
          problems.push(`reason top ${Math.round(r.top)} beside segment bottom ${Math.round(s.bottom)}`);
        const empty = document.querySelector('.billing-preview .preview-empty');
        if (empty && empty.getBoundingClientRect().bottom > p.bottom + 1)
          problems.push('last group past pane bottom');
        return problems.length ? problems.join('; ') : null;
      }),
  },
  {
    id: 'vault-exposure-line',
    scope: SCOPE_LABELS[1],
    section: 'Vault',
    scale: 1,
    check: async (page) =>
      page.evaluate(() => {
        const line = document.querySelector<HTMLElement>('[data-testid="vault-exposure"]');
        if (!line) return 'exposure line not found';
        const cut = line.scrollWidth - line.clientWidth;
        const lh = parseFloat(getComputedStyle(line).lineHeight) || 1;
        const rows = Math.round(line.getBoundingClientRect().height / lh);
        const problems: string[] = [];
        if (cut > 1) problems.push(`text clipped by ${Math.round(cut)}px`);
        if (rows !== 1) problems.push(`rendered ${rows} lines, expected 1`);
        return problems.length ? problems.join('; ') : null;
      }),
  },
  {
    id: 'routines-one-new-button',
    scope: SCOPE_LABELS[1],
    section: 'Routines',
    scale: 1,
    check: async (page) =>
      page.evaluate(() => {
        const pane = document.querySelector('.settings-content');
        if (!pane) return 'settings content not found';
        const buttons = Array.from(pane.querySelectorAll('button')).filter(
          (b) => b.textContent?.trim() === 'New routine',
        );
        return buttons.length === 1 ? null : `${buttons.length} "New routine" buttons, expected 1`;
      }),
  },
  {
    id: 'permissions-not-members',
    scope: SCOPE_LABELS[1],
    section: 'Permissions',
    scale: 1,
    check: async (page) =>
      page.evaluate(() => {
        const own = document.querySelector('.settings-content .ownership');
        if (!own) return 'ownership panel not found';
        const heading = own.querySelector('h2')?.textContent?.trim() ?? '';
        const forms = own.querySelectorAll('form').length;
        const problems: string[] = [];
        if (heading !== 'Permissions') problems.push(`heading "${heading}", expected "Permissions"`);
        if (forms > 0) problems.push(`${forms} invite form(s) shown on Permissions`);
        return problems.length ? problems.join('; ') : null;
      }),
  },
  {
    id: 'settings-label-contrast',
    scope: SCOPE_LABELS[0],
    section: 'Invitations',
    all: true,
    scale: 1,
    check: async (page) => page.evaluate(CONTRAST_JS),
  },
  {
    id: 'soon-reason-contrast',
    scope: SCOPE_LABELS[0],
    section: 'Billing',
    more: [
      [SCOPE_LABELS[0], 'Voice'],
      [SCOPE_LABELS[1], 'Providers'],
      [SCOPE_LABELS[1], 'Routines'],
    ],
    scale: 1,
    check: async (page) =>
      page.evaluate(
        REASON_CONTRAST_JS.replace('worst.ratio >= 3', 'worst.ratio >= 4.5').replace(
          'need 3.00',
          'need 4.50',
        ),
      ),
  },
  {
    id: 'settings-heading-gap',
    scope: SCOPE_LABELS[0],
    section: 'General',
    all: true,
    scale: 1,
    check: async (page) => page.evaluate(SETTINGS_HEADING_GAP_JS),
  },
  {
    id: 'ownership-heading-gap',
    scope: SCOPE_LABELS[0],
    section: 'Invitations',
    more: [
      [SCOPE_LABELS[1], 'Members'],
      [SCOPE_LABELS[1], 'Audit log'],
    ],
    scale: 1,
    check: async (page) => page.evaluate(HEADING_GAP_JS),
  },
];

// Batch 24c: the same checks at 125% as well as 100%.
for (const base of probes.slice()) {
  if (['billing-activity-header', 'vault-exposure-line', 'settings-label-contrast'].includes(base.id))
    probes.push({ ...base, id: base.id + '-125', scale: 1.25 });
}

const selected = probes.filter((p) => only.length === 0 || only.includes(p.id));
let failures = 0;
const ran: Record<string, number> = { '100': 0, '125': 0 };
const browser = await chromium.launch(await chromiumOptions());
try {
  // One app stack per device scale: the owner is created once per stack (see probe-plan.mts).
  for (const group of planStacks(selected)) {
    const stack = await startStack();
    const password = randomBytes(18).toString('base64url');
    try {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: group.scale,
        extraHTTPHeaders: { Origin: stack.webUrl },
      });
      const page = await context.newPage();
      page.on('dialog', (d) => void d.accept());
      await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
      await page.getByLabel('Email').waitFor({ timeout: 90000 });
      await page.getByLabel('Email').fill('owner@example.test');
      await page.getByLabel('Password').fill(password);
      await page.getByRole('button', { name: 'Create owner' }).click();
      await page.waitForFunction(() => !document.body.innerText.includes('Create owner account'), null, {
        timeout: 60000,
      });
      const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
      await welcome.waitFor({ timeout: 15000 }).then(
        () => welcome.click(),
        () => {},
      );
      for (const probe of group.probes) {
        const visits: [string, string][] = probe.all
          ? SETTINGS_PAGES
          : [[probe.scope, probe.section], ...(probe.more ?? [])];
        const problems: string[] = [];
        for (const [scope, section] of visits) {
          await openSection(page, stack.webUrl, scope, section);
          const detail = await probe.check(page).catch((e) => `probe error: ${String(e).slice(0, 200)}`);
          if (detail) problems.push(`${section}: ${detail}`);
          await page.screenshot({
            path: `${shots}/layout-${probe.id}-${section.toLowerCase().replace(/\s+/g, '-')}-${tag}.png`,
          });
        }
        const pct = String(Math.round(probe.scale * 100));
        ran[pct] = (ran[pct] ?? 0) + 1;
        const detail = problems.join(' | ');
        if (detail) {
          failures++;
          console.log(`FAIL ${probe.id} (${pct}%): ${detail}`);
        } else {
          console.log(`PASS ${probe.id} (${pct}%)`);
        }
      }
      await context.close();
    } finally {
      await stack.stop();
    }
  }
} finally {
  await browser.close();
}
console.log(`probes run: 100%: ${ran['100'] ?? 0}, 125%: ${ran['125'] ?? 0}`);
console.log(failures ? `FAIL layout probes: ${failures}` : 'PASS layout probes');
process.exitCode = failures ? 1 : 0;
