// Settings sweep: every button in each Settings section's main pane needs a visible edge or a filled
// background at 100% and 125%, and every disabled control needs a visible one-line Coming-soon reason.
// Sidebar, window chrome and the app rail are excluded by geometry. Writes notes/settings-sweep.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, openSettings } from './harness.mts';
import {
  coverageFailures,
  missingCoverage,
  sectionName,
  openedFromNav,
  scopeSwitchOpened,
  SCOPE_LABELS,
} from '../settings-coverage.mjs';

const shots = 'artifacts/r19-21/screens';
mkdirSync(shots, { recursive: true });
const password = randomBytes(18).toString('base64url');

type Row = {
  section: string;
  scale: number;
  label: string;
  disabled: boolean;
  edge: boolean;
  reason: boolean;
};

async function sidebarSections(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const search = document.querySelector('input[placeholder^="Search settings"]');
    if (!search) return [];
    const right = search.getBoundingClientRect().right;
    return Array.from(document.querySelectorAll('button'))
      .filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.top > 60 && r.left > 60 && r.left < 100;
      })
      .map((b) => b.textContent?.trim() ?? '')
      .filter((t) => t.length > 0);
  });
}

async function measureMain(page: Page, section: string, scale: number): Promise<Row[]> {
  return page.evaluate(
    ({ section, scale }) => {
      const left = 350; // the Settings sidebar ends before this x at 100% and 125%
      const controls = Array.from(
        document.querySelectorAll<HTMLElement>('button, input, select, [role="switch"]'),
      ).filter((el) => {
        // A control below the fold is brought into view first, so the viewport test still applies
        // to it. Only controls inside the settings pane are scrolled; the sidebar and rail stay put.
        if (el.closest('.settings-content'))
          el.scrollIntoView({ block: 'center', inline: 'nearest' });
        const r = el.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0 && r.top > 60 && r.left >= left)) return false;
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!hit && (hit === el || el.contains(hit));
      });
      return controls.map((el) => {
        const cs = getComputedStyle(el);
        const disabled = (el as HTMLButtonElement).disabled === true;
        // No named inner helper: the transpiler's __name wrapper does not exist inside the page.
        // A native checkbox draws its own box, so its box size is its edge. A text input's field is
        // often drawn by its wrapper, so the wrapper counts.
        const box = el.getBoundingClientRect();
        const wrapEl = el.parentElement;
        const isNativeBox = el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox';
        const wc = wrapEl ? getComputedStyle(wrapEl) : cs;
        const ownEdge =
          (cs.borderTopStyle !== 'none' && parseFloat(cs.borderTopWidth) > 0) ||
          (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
        const wrapEdge =
          el.tagName === 'INPUT' &&
          ((wc.borderTopStyle !== 'none' && parseFloat(wc.borderTopWidth) > 0) ||
            (wc.backgroundColor !== 'rgba(0, 0, 0, 0)' && wc.backgroundColor !== 'transparent'));
        const edge = isNativeBox ? box.width >= 12 && box.height >= 12 : ownEdge || wrapEdge;
        const scope =
          el.closest('.setting-row, .setting-group, section, li, fieldset') ?? el.parentElement;
        const reasonEl = scope?.querySelector('.soon-reason');
        const reason = !!reasonEl && (reasonEl.textContent?.trim().length ?? 0) > 0;
        const label = (el.textContent?.trim() || el.getAttribute('aria-label') || el.tagName).slice(
          0,
          60,
        );
        return { section, scale, label, disabled, edge, reason };
      });
    },
    { section, scale },
  );
}

const rows: Row[] = [];
const coverage: {
  section: string;
  scale: number;
  opened: boolean;
  controls: number;
  screenshot: string;
}[] = [];
let sectionList: string[] = [];
const revision = execSync('git rev-parse --short HEAD').toString().trim();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let error = '';
try {
  browser = await chromium.launch(await chromiumOptions());
  for (const scale of [1, 1.25]) {
    const stack = await startStack();
    try {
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
      await page.waitForFunction(
        () => !document.body.innerText.includes('Create owner account'),
        null,
        {
          timeout: 60000,
        },
      );
      const welcome = page.getByRole('button', { name: 'Use my AI subscription' });
      await welcome.waitFor({ timeout: 15000 }).then(
        () => welcome.click(),
        () => {},
      );
      await openSettings(page);
      // Plan: the default scope's sections (the scope button flips to the local scope), then every
      // section of the local scope. Each entry is opened from a fresh page, in its own scope.
      const localScope = SCOPE_LABELS[1];
      const defaultSections = await sidebarSections(page);
      await page
        .getByRole('button', { name: localScope, exact: true })
        .first()
        .click({ timeout: 15000 });
      await page.waitForTimeout(400);
      const localSections = (await sidebarSections(page)).filter((n) => !SCOPE_LABELS.includes(n));
      const plan: { scope: string; section: string }[] = [
        ...defaultSections.map((section) => ({ scope: SCOPE_LABELS[0], section })),
        ...localSections.map((section) => ({ scope: localScope, section })),
      ];
      sectionList = plan.map((p) => sectionName(p.scope, p.section));
      for (const { scope, section } of plan) {
        const name = sectionName(scope, section);
        await page.goto(stack.webUrl, { waitUntil: 'domcontentloaded' });
        await openSettings(page);
        if (scope === localScope) {
          await page
            .getByRole('button', { name: localScope, exact: true })
            .first()
            .click({ timeout: 15000 });
          await page.waitForTimeout(300);
        }
        // Section buttons live in the settings nav only; the app rail has same-named buttons.
        const settingsNav = page.locator('nav[aria-label="Settings sections"]');
        const clicked = await settingsNav
          .getByRole('button', { name: section, exact: true })
          .first()
          .click({ timeout: 15000 })
          .then(
            () => true,
            () => false,
          );
        await page.waitForTimeout(400);
        // Opened means the settings nav marks this section active, or a scope button flipped the scope.
        const activeNav = clicked
          ? await settingsNav
              .locator('button.active')
              .first()
              .innerText()
              .catch(() => '')
          : '';
        const scopeText = await page
          .locator('.settings-scope')
          .first()
          .innerText()
          .catch(() => '');
        const opened =
          clicked && (openedFromNav(section, activeNav) || scopeSwitchOpened(section, scopeText));
        const measured = opened ? await measureMain(page, name, scale) : [];
        rows.push(...measured);
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const shot = `${shots}/settings-sweep-${slug}-${scale === 1 ? 100 : 125}.png`;
        await page.screenshot({ path: shot });
        coverage.push({
          section: name,
          scale,
          opened,
          controls: measured.length,
          screenshot: shot,
        });
      }
      await context.close();
    } finally {
      await stack.stop();
    }
  }
} catch (e) {
  error = (e as Error).message;
} finally {
  if (browser) await browser.close().catch(() => {});
}
const failures = rows.filter((r) => !r.edge || (r.disabled && !r.reason));
const coverageProblems = coverageFailures(coverage);
const missing = missingCoverage(coverage, sectionList, [1, 1.25]);
writeFileSync(
  'artifacts/r19-21/notes/settings-sweep.json',
  JSON.stringify(
    {
      revision,
      scales: [1, 1.25],
      error,
      controls: rows.length,
      failures,
      coverage,
      coverageProblems,
      missing,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `controls measured: ${rows.length}; failures: ${failures.length}${error ? '; error: ' + error : ''}`,
);
for (const f of failures.slice(0, 60))
  console.log(
    `  ${f.scale * 100}% ${f.section} | ${f.label} | edge=${f.edge} disabled=${f.disabled} reason=${f.reason}`,
  );
const ok =
  !error &&
  failures.length === 0 &&
  rows.length > 0 &&
  coverageProblems.length === 0 &&
  missing.length === 0;
for (const p of [...coverageProblems, ...missing.map((m: string) => m + ': not covered')])
  console.log('  coverage: ' + p);
console.log(
  ok
    ? 'PASS settings sweep: every button has an edge and every disabled control has a reason at 100% and 125%'
    : 'FAIL settings sweep',
);
process.exitCode = ok ? 0 : 1;
