import { browserLoginFixture } from '../tests/fixtures/browser-login-server';
import { oauthFixture } from '../tests/fixtures/oauth-server';
import { mailFixture } from '../tests/fixtures/mail-server';
import { launchAuditBrowser } from '../server/chromium';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { auditPage, type Finding } from './audit/geometry';
import { auditServer } from './audit/server';
import { states, fixtures, type AuditState } from './audit/catalog';
export const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
export async function runLayoutAudit(
  options: { fast?: boolean; only?: string; capture?: boolean; outputDir?: string } = {},
) {
  const out =
    options.outputDir ||
    (options.only
      ? 'artifacts/layout-audit-subset'
      : options.fast
        ? 'artifacts/layout-audit-fast'
        : 'artifacts/layout-audit');
  mkdirSync(out, { recursive: true });
  const records: {
    screen: string;
    size: string;
    findings: Finding[];
    acceptedTruncations: number;
    screenshot?: string;
    error?: string;
  }[] = [];
  const expectedScreens =
    states.filter(
      (state) =>
        (!options.fast || state.fast) && (!options.only || new RegExp(options.only).test(state.id)),
    ).length * sizes.length;
  let finished = false;
  const report = () => ({
    generatedAt: new Date().toISOString(),
    mode: options.only ? 'targeted' : options.fast ? 'fast' : 'full',
    screens: records.length,
    expectedScreens,
    complete: finished && records.length === expectedScreens,
    status: !finished
      ? 'PARTIAL'
      : records.length !== expectedScreens || records.some((r) => r.findings.length)
        ? 'FAIL'
        : 'PASS',
    findings: records.reduce((n, r) => n + r.findings.length, 0),
    registryStates: states.length,
    records,
  });
  const save = () => writeFileSync(out + '/results.json', JSON.stringify(report(), null, 2) + '\n');
  const browser = await launchAuditBrowser();
  try {
    for (const size of sizes) {
      for (const profile of ['anonymous', 'empty', 'populated'] as const) {
        const selected = states.filter(
          (s) =>
            s.profile === profile &&
            (!options.fast || s.fast) &&
            (!options.only || new RegExp(options.only).test(s.id)),
        );
        if (!selected.length) continue;
        // Each state gets real auth and its own disposable backend, matching the click crawl.
        // Sharing a mutating server across four pages amplified SSE refreshes into rate limits
        // and leaked open tabs/cleanup plans between unrelated layout fixtures.
        const visit = async (state: AuditState) => {
          const login =
            state.id === 'browser-secure-input' ? await browserLoginFixture() : undefined;
          const host = await auditServer(profile, {
            ...(login ? { AGENTDESK_AUDIT_LOGIN_ORIGIN: login.base } : {}),
            AGENTDESK_ALLOW_LOCAL_MAIL: '1',
            AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
            AGENTDESK_TERMINAL: '1',
            AGENTDESK_TERMINAL_ALLOWLIST: JSON.stringify([
              { command: process.execPath, args: ['--version'] },
            ]),
          });
          const isolated = await browser.newContext({
            viewport: size,
            extraHTTPHeaders: { Origin: host.base },
          });
          const page = await isolated.newPage();
          page.setDefaultTimeout(12000);
          const record = {
            screen: state.id,
            size: `${size.width}x${size.height}`,
            findings: [] as Finding[],
            acceptedTruncations: 0,
            screenshot: undefined as string | undefined,
            error: undefined as string | undefined,
          };
          let mail: Awaited<ReturnType<typeof mailFixture>> | undefined,
            oauth: Awaited<ReturnType<typeof oauthFixture>> | undefined;
          try {
            const data = await fixtures(
              isolated.request,
              host.base,
              profile === 'populated',
              profile === 'anonymous',
              ['team-agent-permissions', 'team-direct-thread'].includes(state.id),
            );
            mail = ['mail-reader', 'mail-tagged'].includes(state.id)
              ? await mailFixture()
              : undefined;
            oauth = state.id === 'mcp-signin-flow' ? await oauthFixture() : undefined;
            await page.addInitScript((onboarding) => {
              if (onboarding) localStorage.removeItem('agentdesk:started');
              else localStorage.setItem('agentdesk:started', 'yes');
            }, state.id.startsWith('onboarding-'));
            await page.goto(host.base);
            if (profile !== 'anonymous') await page.locator('.page-rail').waitFor();
            await page
              .locator('.onboarding,.creating-agent,.conversation,.page-content')
              .first()
              .waitFor({ timeout: 8000 });
            await state.open({
              page,
              base: host.base,
              dataDir: host.dir,
              ...data,
              mail,
              oauth,
              login,
            });
            await page.evaluate(() => document.fonts.ready);
            if (!state.id.includes('hover')) await page.mouse.move(3, 3);
            await page.waitForTimeout(60);
            Object.assign(record, await auditPage(page));
            if (options.capture !== false) {
              record.screenshot = `${record.size}-${state.id}.png`;
              await page.screenshot({
                path: `${out}/${record.screenshot}`,
                animations: 'disabled',
                timeout: 30000,
              });
            }
          } catch (error) {
            record.error = String(error).split('\n').slice(0, 5).join(' ');
            record.findings.push({
              kind: 'unreachable-state',
              target: state.id,
              detail: record.error,
            });
            await page
              .screenshot({ path: `${out}/${record.size}-${state.id}-error.png` })
              .catch(() => {});
          } finally {
            await isolated.close();
            await mail?.close();
            await oauth?.close();
            await login?.close();
            host.close();
          }
          records.push(record);
          save();
          console.log(`${record.size} ${state.id}: ${record.findings.length}`);
        };
        for (let i = 0; i < selected.length; i += 2)
          await Promise.all(selected.slice(i, i + 2).map(visit));
      }
    }
    finished = true;
  } finally {
    await browser.close();
    save();
  }
  return report();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
  const outputDir = process.argv.find((a) => a.startsWith('--output='))?.slice(9);
  const report = await runLayoutAudit({
    fast: process.argv.includes('--fast'),
    only,
    capture: !process.argv.includes('--no-capture'),
    outputDir,
  });
  console.log(
    `${report.screens} states/viewports; ${report.findings} findings. See ${outputDir || (only ? 'artifacts/layout-audit-subset' : report.mode === 'fast' ? 'artifacts/layout-audit-fast' : 'artifacts/layout-audit')}/results.json`,
  );
  if (report.findings) process.exitCode = 1;
}
