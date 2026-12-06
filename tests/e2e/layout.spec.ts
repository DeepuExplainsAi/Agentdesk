import { test, expect } from '@playwright/test';
import { runLayoutAudit } from '../../scripts/layout-audit';
test('registered layout smoke states pass at desktop, tablet and narrow widths', async () => {
  // The expanded 55-state smoke registry opens 165 isolated server/browser cases.
  // Keep every geometry assertion; budget the full matrix, not the older smaller registry.
  test.setTimeout(900000);
  const report = await runLayoutAudit({ fast: true, capture: false });
  expect(report.screens).toBeGreaterThanOrEqual(54);
  expect(
    report.records.flatMap((r) =>
      r.findings.map((f) => ({ screen: r.screen, size: r.size, ...f })),
    ),
  ).toEqual([]);
});

test('layout detector catches clipped, overlapping, covered, undersized and fully escaped content', async ({
  page,
}) => {
  const { auditPage } = await import('../../scripts/audit/geometry');
  await page.setContent(`<style>
    body{margin:0;font:16px sans-serif}button{width:10px;height:10px;padding:0;border:0}
    .overlap{position:absolute;left:100px;top:100px}.clip{position:absolute;top:200px;width:30px;overflow:hidden;white-space:nowrap}
    .outside{position:fixed;left:10px;top:-80px}.obscured{position:absolute;left:300px;top:300px;width:80px;height:30px}
    .cover{position:absolute;left:300px;top:300px;width:80px;height:30px;z-index:2;background:white}
  </style><span class=overlap>First line</span><span class=overlap>Second line</span>
  <div class=clip>Too much clipped text</div><span class=outside>Completely above screen</span>
  <button aria-label=Tiny></button><button class=obscured>Covered</button><div class=cover>Cover</div>`);
  const result = await auditPage(page);
  expect(new Set(result.findings.map((f: any) => f.kind))).toEqual(
    new Set([
      'text-overlap',
      'clipped-text',
      'outside-viewport',
      'small-target',
      'covered-control',
    ]),
  );
});

test('click observer retains transient notices but not focus or pre-existing status', async ({
  page,
}) => {
  const { observeClickNotices } = await import('../../scripts/click-audit');
  await page.setContent('<button>Action</button><div class="toast" role="status">Existing</div>');
  await page.evaluate(() => {
    (window as any).__clickEffects = [];
  });
  await observeClickNotices(page);
  await page.locator('button').focus();
  expect(await page.evaluate(() => (window as any).__clickEffects)).toEqual([]);
  await page.evaluate(async () => {
    const notice = document.querySelector('.toast')!;
    notice.textContent = 'Action unavailable';
    await new Promise((resolve) => setTimeout(resolve, 20));
    notice.remove();
  });
  expect(await page.evaluate(() => (window as any).__clickEffects)).toEqual(['notice']);
});

test('post-action observation reads a navigated destination without replaying the control', async ({
  page,
}) => {
  const { observeSettledPage } = await import('../../scripts/click-audit');
  let clicks = 0;
  await page.route('**/observer-start', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<button onclick="location.href='/observer-destination'">Revoke current fixture</button>`,
    }),
  );
  await page.route('**/observer-destination', (route) => {
    clicks++;
    return route.fulfill({ contentType: 'text/html', body: '<h1>Signed out destination</h1>' });
  });
  await page.goto('/observer-start');
  await Promise.all([
    page.waitForURL('**/observer-destination', { waitUntil: 'domcontentloaded' }),
    page.getByRole('button', { name: 'Revoke current fixture', exact: true }).click(),
  ]);
  const observed = await observeSettledPage(page);
  expect(observed.fingerprint).toContain('Signed out destination');
  expect(observed.effects).toEqual([]);
  expect(clicks).toBe(1);
});

test('fixture rollback waits for direct workflow model steps without delivery rows', async () => {
  const { fixtureBusy } = await import('../../scripts/click-audit');
  expect(fixtureBusy({ deliveries: [], runs: [{ status: 'running' }] })).toBe(true);
  expect(fixtureBusy({ deliveries: [{ status: 'queued' }], runs: [] })).toBe(true);
  expect(fixtureBusy({ deliveries: [{ status: 'running' }], runs: [] })).toBe(true);
  expect(
    fixtureBusy({ deliveries: [{ status: 'complete' }], runs: [{ status: 'approval' }] }),
  ).toBe(false);
});

test('layout detector ignores only the occluded part of a line behind an opaque popover', async ({
  page,
}) => {
  const { auditPage } = await import('../../scripts/audit/geometry');
  await page.setContent(`<style>
    body{margin:0;font:16px sans-serif}
    .line{position:absolute;left:0;top:100px;width:800px}
    .dropdown{position:absolute;left:0;top:100px;width:140px;height:40px;background:white;z-index:3}
    .collision{position:absolute;left:0;top:200px}
    </style><span class=line>A long background line continues far beyond the visible popover and has an uncovered midpoint</span>
    <div class=dropdown>Overlay label</div>
    <span class=collision>First collision</span><span class=collision>Second collision</span>`);
  const result = await auditPage(page);
  const overlaps = result.findings.filter((f) => f.kind === 'text-overlap');
  expect(overlaps).toHaveLength(1);
  expect(overlaps[0].detail).toContain('First collision / Second collision');
});
