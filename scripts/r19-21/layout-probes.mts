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
import { SCOPE_LABELS } from '../settings-coverage.mjs';

const tag = process.argv[2] || 'run';
const only = process.argv.slice(3);
const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });

type Probe = {
  id: string;
  scope: string;
  section: string;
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
];

const selected = probes.filter((p) => only.length === 0 || only.includes(p.id));
const stack = await startStack();
const password = randomBytes(18).toString('base64url');
let failures = 0;
const browser = await chromium.launch(await chromiumOptions());
try {
  for (const scale of [1, 1.25]) {
    const list = selected.filter((p) => p.scale === scale);
    if (list.length === 0) continue;
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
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
    for (const probe of list) {
      await openSection(page, stack.webUrl, probe.scope, probe.section);
      const detail = await probe.check(page).catch((e) => `probe error: ${String(e).slice(0, 200)}`);
      await page.screenshot({ path: `${shots}/layout-${probe.id}-${tag}.png` });
      if (detail) {
        failures++;
        console.log(`FAIL ${probe.id} (${Math.round(probe.scale * 100)}%): ${detail}`);
      } else {
        console.log(`PASS ${probe.id} (${Math.round(probe.scale * 100)}%)`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  await stack.stop();
}
console.log(failures ? `FAIL layout probes: ${failures}` : 'PASS layout probes');
process.exitCode = failures ? 1 : 0;
