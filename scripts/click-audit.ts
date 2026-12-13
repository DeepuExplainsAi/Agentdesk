import { browserLoginFixture } from '../tests/fixtures/browser-login-server';
import { oauthFixture } from '../tests/fixtures/oauth-server';
import { mailFixture } from '../tests/fixtures/mail-server';
import { fixtureLogin } from './audit/auth';
import { chromium, type Page, type Request } from 'playwright-core';
import { launchAuditBrowser } from '../server/chromium';
import { auditServer } from './audit/server';
import { fixtures, states, type AuditState } from './audit/catalog';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  mechanismSnapshot,
  mechanismDiff,
  mechanismSteps,
  writeMechanismReport,
} from './audit/mechanism';
import { pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

type Control = {
  key: string;
  name: string;
  index: number;
  disabled: boolean;
  selected: boolean;
  ariaLabel?: string;
  role?:
    | 'button'
    | 'link'
    | 'menuitem'
    | 'textbox'
    | 'combobox'
    | 'checkbox'
    | 'radio'
    | 'slider'
    | 'spinbutton';
  action?: 'click' | 'fill' | 'select' | 'range';
  inputType?: string;
  reason?: string;
};
type Outcome = {
  evidence?: ReturnType<typeof mechanismDiff>;
  steps?: ReturnType<typeof mechanismSteps>;
  requests?: string[];
  uiChanged?: boolean;
  testId?: string;
  screen: string;
  name: string;
  key: string;
  outcome: string;
  errors: string[];
};
/** This inventory is evaluated in Chromium, rather than inferred from component source. */
export async function inventory(page: Page): Promise<Control[]> {
  return page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role=dialog]')].filter(
      (e) => (e as HTMLElement).offsetWidth > 0,
    );
    const scope = dialogs.at(-1) || document.body;
    const counts = new Map<string, number>();
    return [
      ...scope.querySelectorAll<HTMLElement>(
        'button,[role=button],[role=menuitem],summary,a[href],input:not([type=hidden]),textarea,select',
      ),
    ].flatMap((e, index) => {
      const s = getComputedStyle(e),
        r = e.getBoundingClientRect();
      if (!r.width || !r.height || s.display === 'none' || s.visibility !== 'visible') return [];
      // Ignore underlying controls covered by a modal/drawer/popover. Scroll-only controls remain in the inventory.
      if (r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth) {
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (hit && hit !== e && !e.contains(hit) && !hit.contains(e)) return [];
      }
      const input = e as HTMLInputElement;
      const name = (
        e.getAttribute('aria-label') ||
        (input.labels && [...input.labels].map((label) => label.innerText).join(' ')) ||
        (e.tagName === 'SELECT' ? e.getAttribute('name') : e.innerText || e.textContent) ||
        e.getAttribute('title') ||
        e.getAttribute('placeholder') ||
        input.type ||
        ''
      )
        .replace(/\s+/g, ' ')
        .trim();
      const section = e.closest(
        'nav,aside,header,footer,[role=dialog],.dropdown,.sidebar-menu,.agent-menu,.model-menu,.canvas-tools,.canvas-zoom',
      ) as HTMLElement | null;
      const owner =
        section?.getAttribute('aria-label') ||
        section?.getAttribute('class') ||
        section?.tagName ||
        '';
      const surface = e.closest<HTMLElement>(
        '.page-content,.settings-content,.side-panel,.conversation,.creating-agent',
      );
      const domain = surface
        ? (surface.getAttribute('class') || '') +
          (surface.matches('.settings-content')
            ? ':' + (surface.querySelector('h1,h2')?.textContent || '')
            : '')
        : '';
      const base = `${domain.replace(/\b(active|selected|ready|mobile-open)\b/g, '').trim()}|${owner.replace(/\b(active|selected|ready|mobile-open)\b/g, '').trim()}|${e.tagName}:${input.type || ''}|${(e.getAttribute('class') || '').replace(/\b(active|selected|ready)\b/g, '').trim()}|${name}`;
      const n = counts.get(base) || 0;
      counts.set(base, n + 1);
      const key = base + '|' + n;
      e.dataset.clickAudit = key;
      return [
        {
          key,
          name,
          ariaLabel: e.getAttribute('aria-label') || undefined,
          role: (e.tagName === 'SELECT'
            ? 'combobox'
            : ['checkbox', 'radio'].includes(input.type)
              ? input.type
              : input.type === 'range'
                ? 'slider'
                : input.type === 'number'
                  ? 'spinbutton'
                  : ['INPUT', 'TEXTAREA'].includes(e.tagName)
                    ? 'textbox'
                    : e.tagName === 'A'
                      ? 'link'
                      : e.getAttribute('role') === 'menuitem'
                        ? 'menuitem'
                        : 'button') as Control['role'],
          action: (e.tagName === 'SELECT'
            ? 'select'
            : input.type === 'range'
              ? 'range'
              : ['INPUT', 'TEXTAREA'].includes(e.tagName) &&
                  !['checkbox', 'radio', 'button', 'submit', 'file', 'color'].includes(input.type)
                ? 'fill'
                : 'click') as Control['action'],
          inputType: input.type,
          reason:
            e.getAttribute('title') ||
            e.closest('[title]')?.getAttribute('title') ||
            (input.readOnly
              ? 'Read-only value; selection and copying only'
              : e.matches(':disabled,[aria-disabled=true]')
                ? 'Disabled in the current prerequisite or selection state'
                : undefined),
          index,
          disabled: e.matches(':disabled,[aria-disabled=true]') || Boolean(input.readOnly),
          selected:
            (input.type === 'radio' && input.checked) ||
            e.matches(
              '[aria-current=page],[aria-pressed=true],button.active,button.selected,.agent-row.selected .agent-hit',
            ),
        },
      ];
    });
  });
}
/** Wait only for requests caused by the observed action, not perpetual snapshot polling. */
export async function awaitObservedRequests(
  requests: Iterable<Pick<Request, 'response'>>,
  timeout = 20000,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.all(
        [...requests].map(async (request) => {
          const response = await request.response();
          await response?.finished();
        }),
      ),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Observed control request did not settle')),
          timeout,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function fingerprint(page: Page) {
  return page.evaluate(() =>
    JSON.stringify({
      html: document.body.innerHTML.replace(/data-click-audit="[^"]*"/g, ''),
      storage: { ...localStorage },
      values: [...document.querySelectorAll<HTMLInputElement>('input,textarea,select')].map((e) => [
        e.value,
        e.checked,
      ]),
    }),
  );
}
/** Read the destination atomically: revocation can commit a navigation between two
 * independent evaluate calls. Retry only a destroyed read context, never the action.
 */
export async function observeSettledPage(
  page: Pick<Page, 'evaluate' | 'waitForLoadState'>,
  timeout = 20000,
) {
  const deadline = Date.now() + timeout;
  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('Observed document did not settle');
    await page.waitForLoadState('domcontentloaded', { timeout: remaining });
    try {
      return await page.evaluate(() => {
        const fingerprint = JSON.stringify({
          html: document.body.innerHTML.replace(/data-click-audit="[^"]*"/g, ''),
          storage: { ...localStorage },
          values: [...document.querySelectorAll<HTMLInputElement>('input,textarea,select')].map(
            (e) => [e.value, e.checked],
          ),
        });
        (window as any).__noticeObserver?.disconnect();
        return { fingerprint, effects: ((window as any).__clickEffects || []) as string[] };
      });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !/Execution context was destroyed|Cannot find context with specified id/.test(error.message)
      )
        throw error;
      if (Date.now() >= deadline)
        throw new Error('Observed document did not settle', { cause: error });
    }
  }
}
/** Observe transient, user-visible notices at mutation time, not after their timeout.
 * Focus/hover changes and pre-existing notices never count as an effect. */
export async function observeClickNotices(page: Page) {
  await page.evaluate(() => {
    let previous = document.querySelector('.toast[role="status"]')?.textContent || '';
    const observer = new MutationObserver(() => {
      const notice = document.querySelector<HTMLElement>('.toast[role="status"]');
      const text = notice?.textContent?.trim() || '';
      if (text && text !== previous && notice && notice.getBoundingClientRect().width > 0)
        ((window as any).__clickEffects ||= []).push('notice');
      previous = text;
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    (window as any).__noticeObserver = observer;
  });
}
/** Direct workflow model steps do not create delivery rows. Both must settle. */
export function fixtureBusy(state: {
  deliveries: { status: string }[];
  runs: { status: string }[];
}) {
  return (
    state.deliveries.some((d) => ['queued', 'running'].includes(d.status)) ||
    state.runs.some((r) => r.status === 'running')
  );
}
export async function runClickAudit(
  options: { only?: string; fast?: boolean; outputDir?: string } = {},
) {
  const out =
    options.outputDir || (options.only ? 'artifacts/click-audit-subset' : 'artifacts/click-audit');
  let finished = false;
  let completedStates = 0;
  mkdirSync(out, { recursive: true });
  const browser = await launchAuditBrowser();
  const outcomes: Outcome[] = [],
    disabled = new Set<string>(),
    seen = new Set<string>();
  const chosen = states.filter(
    (s) => (!options.only || new RegExp(options.only).test(s.id)) && (!options.fast || s.fast),
  );
  const save = () =>
    writeFileSync(
      out + '/results.json',
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          states: chosen.length,
          completedStates,
          complete: finished && completedStates === chosen.length,
          stateIds: chosen.map((state) => state.id),
          status: !finished
            ? 'PARTIAL'
            : completedStates !== chosen.length || outcomes.some((o) => o.errors.length)
              ? 'FAIL'
              : 'PASS',
          distinctControls: seen.size,
          disabledControls: disabled.size,
          failures: outcomes.filter((o) => o.errors.length).length,
          outcomes,
        },
        null,
        2,
      ) + '\n',
    );
  const visit = async (state: AuditState) => {
    const login = state.id === 'browser-secure-input' ? await browserLoginFixture() : undefined;
    const mail = ['mail-reader', 'mail-tagged'].includes(state.id)
      ? await mailFixture()
      : undefined;
    const oauth = state.id === 'mcp-signin-flow' ? await oauthFixture() : undefined;
    const host = await auditServer('click-' + state.id, {
      ...(login ? { AGENTDESK_AUDIT_LOGIN_ORIGIN: login.base } : {}),
      AGENTDESK_MECHANISM_TRACE: '1',
      AGENTDESK_ALLOW_LOCAL_MAIL: '1',
      AGENTDESK_TERMINAL: '1',
      AGENTDESK_TERMINAL_ALLOWLIST: JSON.stringify([
        { command: process.execPath, args: ['--version'] },
      ]),
      AGENTDESK_ALLOW_LOCAL_PROVIDERS: '1',
    });
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { Origin: host.base },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    try {
      const data = await fixtures(
        context.request,
        host.base,
        state.profile === 'populated',
        state.profile === 'anonymous',
        ['team-agent-permissions', 'team-direct-thread'].includes(state.id),
      );
      // Test-only database rollback in this disposable workspace: preserves IDs while
      // replaying destructive buttons. Never opens the user's configured workspace.
      const db = new DatabaseSync(join(host.dir, 'agentdesk.db'));
      const baseline = Object.fromEntries(
        ['documents', 'messages', 'deliveries', 'auth_users'].map((table) => [
          table,
          db.prepare('SELECT * FROM ' + table).all(),
        ]),
      );
      const restore = async () => {
        if (state.profile === 'anonymous') return;
        await fixtureLogin(context.request, host.base);
        let live = await data.api('workspace.snapshot');
        const busy = () => fixtureBusy(live);
        for (let attempt = 0; busy() && attempt < 100; attempt++) {
          await new Promise((r) => setTimeout(r, 200));
          live = await data.api('workspace.snapshot');
        }
        if (busy())
          throw new Error('Background fixture delivery/workflow did not settle before rollback');
        for (const tab of live.browserTabs) await data.api('browser.close', { id: tab.id });
        db.exec('BEGIN IMMEDIATE');
        try {
          for (const table of ['documents', 'messages', 'deliveries', 'auth_users']) {
            db.exec('DELETE FROM ' + table);
            for (const row of baseline[table]) {
              const values = Object.values(row);
              db.prepare(
                'INSERT INTO ' + table + ' VALUES(' + values.map(() => '?').join(',') + ')',
              ).run(...(values as any[]));
            }
          }
          db.exec('COMMIT');
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      };

      await context.addInitScript((onboarding) => {
        localStorage.setItem('agentdesk:language', 'en');
        localStorage.removeItem('agentdesk:appearance');
        if (onboarding) localStorage.removeItem('agentdesk:started');
        else localStorage.setItem('agentdesk:started', 'yes');
        // Observe actual browser effects, without replacing their implementations.
        (window as any).__clickEffects = [];
        document.addEventListener(
          'invalid',
          () => (window as any).__clickEffects.push('native-validation'),
          true,
        );
        if (window.speechSynthesis)
          for (const key of ['speak', 'cancel'] as const) {
            const original = window.speechSynthesis[key].bind(window.speechSynthesis);
            (window.speechSynthesis as any)[key] = (...args: any[]) => {
              (window as any).__clickEffects.push('speech-' + key);
              return (original as any)(...args);
            };
          }
        const write = navigator.clipboard?.writeText.bind(navigator.clipboard);
        if (write)
          navigator.clipboard.writeText = async (text) => {
            await write(text);
            (window as any).__clickEffects.push('clipboard');
          };
      }, state.id.startsWith('onboarding-'));
      const open = async () => {
        const page = await context.newPage();
        page.setDefaultTimeout(20000);
        try {
          await page.goto(host.base);
          if (state.profile !== 'anonymous') await page.locator('.page-rail').waitFor();
          await page
            .locator('.onboarding,.creating-agent,.conversation,.page-content')
            .first()
            .waitFor();
          await state.open({
            page,
            base: host.base,
            dataDir: host.dir,
            ...data,
            mail,
            oauth,
            login,
          });
          await page.mouse.move(3, 3);
          await page.waitForTimeout(80);
          return page;
        } catch (error) {
          await page.close();
          throw error;
        }
      };
      const initial = await open();
      const controls = await inventory(initial);
      // A previous click may persist compact navigation, theme or other preferences.
      // Replay every control from this state's actual starting storage, rather than
      // letting one user's toggle erase the next control from the inventory.
      const initialStorage = await initial.evaluate(() => ({ ...localStorage }));
      await context.addInitScript((storage) => {
        localStorage.clear();
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, initialStorage);
      await initial.close();
      for (const control of controls) {
        if (control.disabled) {
          if (!disabled.has(control.key))
            outcomes.push({
              screen: state.id,
              key: control.key,
              name: control.name,
              outcome: 'disabled: ' + control.reason,
              errors: [],
            });
          disabled.add(control.key);
          continue;
        }
        if (seen.has(control.key)) continue;
        seen.add(control.key);
        const result: Outcome = {
          screen: state.id,
          name: control.name,
          key: control.key,
          outcome: 'pending',
          errors: [],
        };
        let page: Page | undefined;
        try {
          await restore();
          page = await open();
          const current = await inventory(page),
            target = current.find((c) => c.key === control.key);
          if (!target) throw new Error('Control disappeared on state replay');
          const accessibleName = target.ariaLabel || target.name;
          const labelled = accessibleName
            ? page.getByRole(target.role || 'button', { name: accessibleName, exact: true })
            : undefined;
          // Snapshot refreshes also replace repeated controls (one Reply/Approve per
          // message/task). Preserve the accessible ordinal, not a disposable DOM
          // attribute, while refusing to guess when inventory and role counts differ.
          const peers = current.filter(
            (candidate) =>
              candidate.role === target.role &&
              (candidate.ariaLabel || candidate.name) === accessibleName,
          );
          const count = labelled ? await labelled.count() : 0;
          const selector =
            labelled && count === peers.length && peers.indexOf(target) >= 0
              ? labelled.nth(peers.indexOf(target))
              : page.locator('[data-click-audit=' + JSON.stringify(control.key) + ']');
          let requests = 0,
            browserEffect = '';
          // Every request the press caused is awaited, including one that finishes during the
          // settle wait below. Removing a finished request from this set let the audit sample
          // the page before a finished response was rendered.
          const pendingRequests = new Set<Request>();
          // A native confirm is the user's choice to proceed: accept it so the confirmed action runs.
          // Without a listener Playwright dismisses the dialog and the control looks dead.
          page.on('dialog', (d) => void d.accept());
          page.on('pageerror', (e) => result.errors.push('pageerror: ' + e.message));
          page.on('console', (m) => {
            if (m.type() === 'error') result.errors.push('console: ' + m.text());
          });
          page.on('request', (r) => {
            if (r.method() !== 'GET') {
              requests++;
              let command = '';
              try {
                command = r.postDataJSON()?.command || '';
              } catch {}
              if (!['workspace.snapshot', 'browser.loginRequests'].includes(command))
                pendingRequests.add(r);
            }
          });
          page.on('requestfailed', (r) => {
            if (!r.failure()?.errorText.includes('ERR_ABORTED'))
              result.errors.push(
                'request failed: ' + r.url().replace(host.base, '') + ' ' + r.failure()?.errorText,
              );
          });
          page.on('response', (r) => {
            if (r.status() >= 400)
              result.errors.push('HTTP ' + r.status() + ' ' + r.url().replace(host.base, ''));
          });
          page.on('download', () => (browserEffect = 'download'));
          page.on('filechooser', () => (browserEffect = 'filechooser'));
          page.on('popup', async (popup) => {
            browserEffect = 'window';
            await popup.close();
          });
          const innerBefore = mechanismSnapshot(db, host.dir);
          const sequence = mechanismSteps(host.dir).at(-1)?.seq || 0;
          const requestNames: string[] = [];
          page.on('request', (request) => {
            if (request.method() !== 'GET') {
              let name = request.method() + ' ' + new URL(request.url()).pathname;
              try {
                name += ' ' + (request.postDataJSON()?.command || '');
              } catch {}
              if (!name.endsWith('browser.loginRequests')) requestNames.push(name);
            }
          });
          const before = await fingerprint(page);
          await observeClickNotices(page);
          if (target.action === 'fill') {
            const type = target.inputType;
            const value =
              type === 'number'
                ? await selector.evaluate((e: HTMLInputElement) => {
                    // At the top of its range the audit steps down, so the press changes the value.
                    const step = Number(e.step) || 1;
                    const current = Number(e.value || 0);
                    const max = Number(e.max) || 100;
                    const min = Number(e.min) || 0;
                    const next = current + step <= max ? current + step : current - step;
                    return String(Math.min(max, Math.max(min, next)));
                  })
                : type === 'email'
                  ? 'fixture@example.test'
                  : type === 'url'
                    ? 'https://example.org/'
                    : type === 'date'
                      ? '2030-01-15'
                      : type === 'time'
                        ? '11:45'
                        : type === 'datetime-local'
                          ? '2030-01-15T11:45'
                          : type === 'password'
                            ? 'fixture-only-password-12'
                            : 'fixture';
            await selector.fill(value);
            // Solid may replace the edited node synchronously. Blur via the actual
            // keyboard rather than requiring an obsolete inventory attribute to survive.
            await page.keyboard.press('Tab');
          } else if (target.action === 'select') {
            const alternative = await selector.evaluate(
              (e: HTMLSelectElement) =>
                [...e.options].find((o) => !o.disabled && o.value !== e.value)?.value,
            );
            if (alternative !== undefined) await selector.selectOption(alternative);
            else {
              await selector.focus();
              await selector.press('ArrowDown');
              browserEffect = 'native select: only available option';
            }
          } else if (target.action === 'range') {
            await selector.focus();
            // At the top of its range, ArrowRight changes nothing: step down instead.
            const atMax = await selector.evaluate(
              (e: HTMLInputElement) => Number(e.value) >= Number(e.max),
            );
            await selector.press(atMax ? 'ArrowLeft' : 'ArrowRight');
          } else await selector.click();
          await page.waitForTimeout(550);
          await awaitObservedRequests(pendingRequests);
          await page.waitForTimeout(80);
          // Session revocation/sign-out can navigate after the command has resolved.
          // Observe the settled destination document, not a destroyed execution context.
          const observed = await observeSettledPage(page);
          const after = observed.fingerprint,
            effects = observed.effects;
          result.evidence = mechanismDiff(innerBefore, mechanismSnapshot(db, host.dir));
          result.steps = mechanismSteps(host.dir).filter(
            (step) => step.seq > sequence && step.subject !== 'browser.loginRequests',
          );
          result.requests = requestNames;
          result.uiChanged = before !== after;
          result.testId = 'click:' + state.id + ':' + control.key;
          result.outcome =
            browserEffect ||
            effects.join(',') ||
            (before !== after
              ? 'rendered-change'
              : result.evidence.rows.some((row) => !row.startsWith('audit_log:')) ||
                  result.evidence.files.length
                ? 'persisted-change'
                : control.selected
                  ? 'already-selected'
                  : 'dead-click');
          if (result.outcome === 'dead-click')
            result.errors.push(
              'No rendered, state, command, browser, clipboard or native-validation effect',
            );
          if (result.errors.length)
            await page
              .screenshot({
                path: out + '/' + state.id + '-' + outcomes.length + '.png',
                timeout: 20000,
              })
              .catch(() => {});
        } catch (error) {
          await page
            ?.screenshot({
              path: out + '/' + state.id + '-' + outcomes.length + '-error.png',
              timeout: 20000,
            })
            .catch(() => {});
          result.outcome = 'failed';
          result.errors.push(String(error).split('\n').slice(0, 24).join(' '));
        } finally {
          await page?.close();
        }
        outcomes.push(result);
        save();
        console.log(
          `${state.id} · ${control.name.slice(0, 65)}: ${result.outcome}${result.errors.length ? ' FAIL ' + result.errors.join('; ') : ''}`,
        );
      }
      db.close();
      completedStates++;
    } catch (error) {
      outcomes.push({
        screen: state.id,
        key: 'state',
        name: state.id,
        outcome: 'unreachable-state',
        errors: [String(error)],
      });
      save();
    } finally {
      await context.close();
      host.close();
      await mail?.close();
      await oauth?.close();
      await login?.close();
    }
  };
  try {
    // Each state can launch its own real Chromium pane; bound peak memory, not coverage.
    for (let i = 0; i < chosen.length; i += 2) await Promise.all(chosen.slice(i, i + 2).map(visit));
    finished = true;
  } finally {
    await browser.close();
    save();
    if (!options.only && !options.fast)
      await writeMechanismReport(
        outcomes,
        {
          complete: finished && completedStates === chosen.length,
          states: completedStates,
        },
        options.outputDir ? join(out, 'MECHANISM.md') : undefined,
      );
  }
  return {
    outcomes,
    failures: outcomes.filter((o) => o.errors.length).length,
    distinctControls: seen.size,
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runClickAudit({
    only: process.argv.find((a) => a.startsWith('--only='))?.slice(7),
    fast: process.argv.includes('--fast'),
    outputDir: process.argv.find((a) => a.startsWith('--output='))?.slice(9),
  });
  console.log(`${result.distinctControls} distinct enabled controls; ${result.failures} failures`);
  if (result.failures) process.exitCode = 1;
}
