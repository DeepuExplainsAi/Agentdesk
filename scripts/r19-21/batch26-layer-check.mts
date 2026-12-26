// Batch 26 shell 3.2 (layer scale). The side panel is open; a dialog is opened from inside it (the
// panel's Settings tab > Permissions, which mounts the agent depth dialog). Measured:
// - the dialog overlay covers the viewport and is the element at the viewport centre;
// - the dialog takes the pointer at its own centre;
// - the panel behind is dimmed: the panel centre hits the overlay, and the overlay has a backdrop;
// - the first Escape closes only the dialog;
// - the second Escape closes the panel, the thread is usable, and focus returns to the first opener
//   (the Open side panel button).
// Usage: npx tsx scripts/r19-21/batch26-layer-check.mts <1440|390> <red|green>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium, type Page } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { openSeededThread } from './thread-seed.mts';

const width = Number(process.argv[2] || 1440);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch26-layers.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};

// Geometry and stacking of the current state, in the page.
const STATE = `(() => {
  const ov = [...document.querySelectorAll('.modal-overlay')];
  const overlay = ov.at(-1) || null;
  const dialog = overlay ? overlay.querySelector('[role="dialog"]') : null;
  const panel = document.querySelector('.side-panel');
  const at = (x, y) => {
    const el = document.elementFromPoint(x, y);
    return el ? el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').filter(Boolean)[0] : '') : null;
  };
  const r = (el) => (el ? (({ left, top, right, bottom }) => [left, top, right, bottom].map((v) => Math.round(v)))(el.getBoundingClientRect()) : null);
  const cs = (el) => (el ? getComputedStyle(el) : null);
  const W = innerWidth, H = innerHeight;
  const pick = (x, y, sel) => { const el = document.elementFromPoint(x, y); return !!el && !!el.closest(sel); };
  const active = document.activeElement;
  const out = {
    overlays: ov.length,
    overlayRect: r(overlay),
    overlayZ: cs(overlay) && cs(overlay).zIndex,
    overlayBackdrop: cs(overlay) && cs(overlay).backgroundColor,
    dialogRect: r(dialog),
    panelRect: r(panel),
    panelZ: cs(panel) && cs(panel).zIndex,
    panelOpen: !!panel,
    viewport: [W, H],
    centreHitsOverlay: !!overlay && pick(W / 2, H / 2, '.modal-overlay') && (overlay.getBoundingClientRect().width >= W - 1),
    centreHit: at(W / 2, H / 2),
    dialogCentreHitsDialog: !!dialog && (() => { const b = dialog.getBoundingClientRect(); return pick(b.left + b.width / 2, b.top + b.height / 2, '[role="dialog"]'); })(),
    panelCentreHitsOverlay: !!overlay && !!panel && (() => { const b = panel.getBoundingClientRect(); return pick(b.left + b.width / 2, b.top + b.height / 2, '.modal-overlay'); })(),
    panelCentreHit: !!panel ? (() => { const b = panel.getBoundingClientRect(); return at(b.left + b.width / 2, b.top + b.height / 2); })() : null,
    activeIsOpener: !!active && active.dataset && active.dataset.probeOpener === '1',
    active: active ? active.tagName.toLowerCase() + ' ' + (active.getAttribute('aria-label') || active.textContent || '').trim().slice(0, 40) : null,
    composerUsable: (() => { const t = document.querySelector('.composer textarea'); if (!t) return false; const b = t.getBoundingClientRect(); return b.width > 0 && !t.disabled && pick(b.left + b.width / 2, b.top + b.height / 2, '.composer'); })(),
  };
  return out;
})()`;

function show(label: string, s: any) {
  say(`${label}: ${JSON.stringify(s)}`);
}

async function main() {
  const browser = await chromium.launch(await chromiumOptions());
  let seeded;
  try {
    seeded = await openSeededThread(browser, { width, height });
    const page: Page = seeded.page;
    await page.getByRole('button', { name: 'Seeded thread' }).first().click().catch(() => {});
    await page.waitForTimeout(500);
    await page.evaluate(`document.querySelector('button[aria-label="Open side panel"]')?.setAttribute('data-probe-opener','1')`);
    await page.locator('button[aria-label="Open side panel"]').first().click();
    await page.waitForSelector('.side-panel', { timeout: 10000 });
    // Launcher tile "Agent settings" opens the agent editor; its "Permissions" link sets the panel to
    // Permissions, which mounts the agent depth dialog inside the side panel.
    await page.locator('.side-panel .side-panel-launcher button', { hasText: 'Agent settings' }).first().click();
    await page.waitForTimeout(300);
    await page.locator('.editor-link', { hasText: 'Permissions' }).first().click();
    await page.waitForSelector('.side-panel', { timeout: 10000 });
    await page.waitForSelector('.modal-overlay', { timeout: 10000 });
    await page.waitForTimeout(500);

    say(`## ${width} ${tag}`);
    const open: any = await page.evaluate(STATE);
    show('open (dialog from inside the panel)', open);
    await page.screenshot({ path: `${shots}/batch26-layers-${width}-${tag}-open.png` });

    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const esc1: any = await page.evaluate(STATE);
    show('after Escape 1', esc1);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const esc2: any = await page.evaluate(STATE);
    show('after Escape 2', esc2);
    await page.screenshot({ path: `${shots}/batch26-layers-${width}-${tag}-closed.png` });

    const checks = {
      overlayCoversViewport: !!open.overlayRect && open.overlayRect[0] <= 0 && open.overlayRect[1] <= 0 && open.overlayRect[2] >= open.viewport[0] && open.overlayRect[3] >= open.viewport[1],
      overlayAtCentre: open.centreHitsOverlay === true,
      dialogTakesPointer: open.dialogCentreHitsDialog === true,
      panelDimmed: open.panelCentreHitsOverlay === true && open.overlayBackdrop !== 'rgba(0, 0, 0, 0)' && open.overlayBackdrop !== 'transparent',
      escape1ClosesOnlyDialog: esc1.overlays === 0 && esc1.panelOpen === true,
      escape2ClosesPanel: esc2.panelOpen === false,
      escape2FocusOnOpener: esc2.activeIsOpener === true,
      threadUsableAfterEscape2: esc2.composerUsable === true && esc2.overlays === 0,
    };
    const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
    const ok = failed.length === 0;
    say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'} failed=[${failed.join(', ')}] ${JSON.stringify(checks)}`);
    console.log(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'} failed=[${failed.join(',')}]`);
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
