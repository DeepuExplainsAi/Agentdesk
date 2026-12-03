import { test, expect } from '@playwright/test';
import { runLayoutAudit } from '../../scripts/layout-audit';
test('registered layout smoke states pass at desktop, tablet and narrow widths', async () => {
  test.setTimeout(240000);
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
    notice.textContent = 'Coming soon';
    await new Promise((resolve) => setTimeout(resolve, 20));
    notice.remove();
  });
  expect(await page.evaluate(() => (window as any).__clickEffects)).toEqual(['notice']);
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
