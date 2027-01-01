import { assertRecordingHasRoom, recordInteractiveStep, registerBrowserTeaching, recordingAttachment } from './browser-teaching';
import { idleThresholdMs, reapCandidates } from './browser-reaper';
import { browserProcedure, type BrowserProcedure } from '../shared/browser-teaching';
import { rejectConsent, inspectChallenge, safeTabUrl } from './browser-depth';
import { coordinateAllowed, tabAllowed, typedTextAllowed } from './browser-bounds';
import { openTabsInSameProfile } from './browser-tab-limit';
import { openTabsList } from './browser-open-tabs';
import type { Secrets } from './secrets';
import { agentAccessLevel, currentActor } from './request-context';
import { assertSpawnAllowed } from './safe-mode';
import { profileIdForName } from './browser-partitions';
import { publicFetch } from './network-policy';
import { DownloadPolicy } from './download-policy';
import { attachDownloads } from './download-handler';
import { join } from 'node:path';
import { PublicError } from './public-error';
import { readFileSync } from 'node:fs';
import type { Browser, Page, BrowserContext } from 'playwright-core';
import type { Core } from './core';
import { uid } from './core';
import { registerBrowserLogin } from './browser-login';
import type { BrowserTab } from '../shared/types';
export function validateBrowserUrl(value: string) {
  if (value === 'agentdesk://welcome') return value;
  let url: URL;
  try {
    url = new URL(value.includes('://') ? value : 'https://' + value);
  } catch {
    throw new PublicError('Enter a valid web address');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
    throw new PublicError('Only HTTP(S) pages without embedded credentials are allowed');
  return url.toString();
}
/** Idle background tabs unload after 15 minutes (spec file 04, section 4). */
export const BROWSER_IDLE_UNLOAD_MS = 900000;

export class BrowserService {
  cleanup: () => void;
  browser?: Browser;
  launching?: Promise<Browser>;
  pages = new Map<string, Page>();
  contexts = new Map<string, BrowserContext>();
  pending = new Map<string, Promise<Page>>();
  pendingContexts = new Map<string, Promise<BrowserContext>>();
  private actionTails = new Map<string, Promise<unknown>>();
  private replayingTabs = new Map<string, () => void>();
  closed = false;
  humanUse = new Set<string>();
  privateContexts = new Set<string>();
  referenceGeneration = 0;
  captureProtected = new Set<string>();
  captureEpoch = new Map<string, number>();
  lastUsed = new Map<string, number>();
  idleTimer: ReturnType<typeof setInterval>;
  downloads = new DownloadPolicy();
  constructor(
    readonly core: Core,
    readonly secrets?: Secrets,
    /** AUD-00-267: low system memory shortens the idle unload threshold from 900 s to 300 s. */
    private readonly underPressure: () => boolean = () => false,
  ) {
    for (const tab of core.store.all<BrowserTab>('browserTabs'))
      if (tab.ephemeral) core.store.remove('browserTabs', tab.id);
    registerBrowserLogin(this);
    registerBrowserTeaching(this);
    this.idleTimer = setInterval(() => void this.unloadIdle(), 60000);
    this.idleTimer.unref();
    this.cleanup = () => {
      for (const [id, page] of this.pages)
        if (!core.store.get('browserTabs', id)) {
          void page.close().catch(() => {});
          this.pages.delete(id);
        }
      for (const [id, context] of this.contexts)
        if (!core.store.all<any>('agents').some((a) => this.contextKey(a.id) === id)) {
          void context.close().catch(() => {});
          this.contexts.delete(id);
          if (!id.startsWith('profile:') && id !== 'shared')
            this.secrets?.remove('browser-profile-' + id);
        }
    };
    core.events.on('change', this.cleanup);
    core.handlers.set('browser.session', async ({ agentId, mode, name }) => {
      if (currentActor() && currentActor()!.role !== 'owner')
        throw new PublicError('Owner role required');
      core.require('agents', agentId);
      if (mode === 'named' && !name) throw new PublicError('Name the shared profile');
      for (const tab of core.store
        .all<BrowserTab>('browserTabs')
        .filter((t) => t.agentId === agentId)) {
        await this.pages.get(tab.id)?.close();
        this.pages.delete(tab.id);
      }
      return core.store.put('browserSessionModes', { id: agentId, mode, name });
    });
    core.handlers.set('browser.focus', ({ id }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      if (['chat', 'manage'].includes(agentAccessLevel(currentActor(), tab.agentId)))
        this.humanUse.add(id);
      return core.store.put('browserFocus', { id: tab.agentId, tabId: id });
    });
    core.handlers.set('browser.agentClose', async ({ id, agentId }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      this.assertAgentTab(tab, agentId);
      return core.execute('browser.close', { id });
    });
    core.handlers.set('browser.profile', async ({ agentId, action }) => {
      if (currentActor() && currentActor()!.role !== 'owner')
        throw new PublicError('Owner role required');
      core.require('agents', agentId);
      const key = 'browser-profile-' + this.contextKey(agentId);
      if (action === 'save') {
        if (this.privateContexts.has(this.contextKey(agentId)))
          throw new PublicError(
            'Profile saving disabled after a private popup; credentials remain memory-only',
          );
        if (!this.secrets) throw new PublicError('Secret storage unavailable');
        const context = await this.context(agentId);
        const state = JSON.stringify(await context.storageState());
        if (
          this.privateContexts.has(this.contextKey(agentId)) ||
          context !== this.contexts.get(this.contextKey(agentId))
        )
          throw new PublicError('Profile capture invalidated by private popup or context change');
        this.secrets.set(key, state);
      }
      if (action === 'delete') this.secrets?.remove(key);
      if (action === 'restore') {
        const contextId = this.contextKey(agentId);
        await this.contexts.get(contextId)?.close();
        this.contexts.delete(contextId);
        this.privateContexts.delete(contextId);
        for (const [id, page] of this.pages) {
          if (core.store.get<BrowserTab>('browserTabs', id)?.agentId === agentId) {
            await page.close().catch(() => {});
            this.pages.delete(id);
          }
        }
      }
      return { saved: !!this.secrets?.get(key) };
    });
    core.handlers.set('browser.teach', ({ id, recording, conversationId }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      const old = core.store.get<any>('browserRecordings', id);
      const cid = recording
        ? conversationId || tab.agentId
        : old?.conversationId || conversationId || tab.agentId;
      const thread = core.store.get<{ agentId: string }>('threads', cid),
        channel = core.store.get<{ agentIds: string[] }>('channels', cid);
      const validScope =
        cid === tab.agentId ||
        thread?.agentId === tab.agentId ||
        !!channel?.agentIds.includes(tab.agentId);
      if (recording && !validScope)
        throw new PublicError('Conversation does not belong to this agent');
      return core.store.transaction(() => {
        const row = core.store.put('browserRecordings', {
          id,
          agentId: tab.agentId,
          url: recording ? tab.url : old?.url || tab.url,
          conversationId: recording ? cid : old?.conversationId || cid,
          recording,
          startedAt: recording ? Date.now() : old?.startedAt,
          sessionId: recording ? uid('recording') : old?.sessionId,
          steps: recording ? [] : old?.steps || [],
        });
        core.store.put('browserTabs', {
          ...tab,
          recording,
          recordingStartedAt: recording ? row.startedAt : undefined,
        });
        if (old?.recording && !recording && validScope) recordingAttachment(this, tab, row);
        return row;
      });
    });
    core.handlers.set('browser.lessons', ({ agentId }) =>
      core.store.all<any>('browserLessons').filter((l) => l.agentId === agentId),
    );
    core.handlers.set('browser.lesson', async (input) => {
      const tab = core.require<BrowserTab>('browserTabs', input.tabId);
      if (tab.agentId !== input.agentId) throw new PublicError('Lesson agent mismatch');
      if (agentAccessLevel(currentActor(), tab.agentId) !== 'manage')
        throw new PublicError('Manage permission required to review browser lessons');
      const recording = core.store.get<any>('browserRecordings', input.tabId);
      browserProcedure.parse({
        version: 1,
        url: recording?.url || tab.url,
        steps: input.steps,
        parameters: input.parameters,
      });
      const id = input.id || uid('lesson');
      const old = input.id ? core.require<any>('browserLessons', id) : undefined;
      if (old && old.agentId !== input.agentId)
        throw new PublicError('Lesson belongs to another agent');
      const row = core.store.put('browserLessons', {
        ...input,
        id,
        url: recording?.url || tab.url,
      });
      if (!old && !Object.keys(input.parameters).length) {
        const r = await core.execute('routine.save', {
          name: input.name,
          agentId: input.agentId,
          prompt: 'Replay reviewed browser lesson',
          kind: 'daily',
          time: '09:00',
          timezone: 'UTC',
          startAt: Date.now(),
          enabled: false,
        });
        core.store.put('routines', { ...r, browserLessonId: id });
      }
      if (Object.keys(input.parameters).length)
        for (const routine of core.store.all<
          import('../shared/types').Routine & { browserLessonId?: string }
        >('routines'))
          if (routine.browserLessonId === id)
            core.store.put('routines', { ...routine, enabled: false });
      return row;
    });
    core.handlers.set('browser.replay', async ({ id, tabId, values }) => {
      const lesson = core.require<any>('browserLessons', id);
      const tab = core.require<BrowserTab>('browserTabs', tabId);
      if (tab.agentId !== lesson.agentId) throw new PublicError('Lesson agent mismatch');
      // Spec file 01 row 22: no replay on a tab that holds unsubmitted secret input.
      if (this.captureProtected.has(tabId)) throw new PublicError('Replay paused during secure input');
      return this.replayProcedure(
        browserProcedure.parse({
          version: 1,
          url: lesson.url,
          steps: lesson.steps,
          parameters: lesson.parameters || {},
        }),
        tabId,
        values,
        false,
      );
    });
    // AUD-03-096-E: the open tabs list. Focus comes from the agent's focus record; PiP rectangles are not tracked yet.
    core.handlers.set('browser.openTabs', () =>
      openTabsList(
        core.store.all<BrowserTab>('browserTabs').map((tab) => ({
          id: tab.id,
          agentId: tab.agentId,
          url: tab.url,
          focused: core.store.get<any>('browserFocus', tab.agentId)?.tabId === tab.id,
        })),
        (agentId) => this.contextKey(agentId),
      ),
    );
    core.handlers.set('browser.open', async ({ agentId, url }) => {
      core.require('agents', agentId);
      // AUD-04-008: the tab cap counts the tabs in the agent's profile (dedicated or shared).
      if (
        !tabAllowed(
          openTabsInSameProfile(core.store.all<BrowserTab>('browserTabs'), agentId, (id) => this.contextKey(id)),
        )
      )
        throw new PublicError('Up to 25 browser tabs per profile');
      const tab = {
        id: uid('tab'),
        agentId,
        url: validateBrowserUrl(url),
        title: 'New page',
        takeover: false,
      };
      core.store.put('browserTabs', tab);
      core.store.put('browserFocus', { id: agentId, tabId: tab.id });
      try {
        await this.page(tab.id);
        return core.require('browserTabs', tab.id);
      } catch (e) {
        core.store.remove('browserTabs', tab.id);
        throw e;
      }
    });
    core.handlers.set('browser.close', async ({ id }) => {
      core.require('browserTabs', id);
      await this.pages.get(id)?.close();
      this.pages.delete(id);
      core.store.remove('browserTabs', id);
      return { ok: true };
    });
    core.handlers.set('browser.navigate', async ({ id, url }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      // Spec file 01 row 22: no navigation while unsubmitted secret input is in the tab.
      if (this.captureProtected.has(id)) throw new PublicError('Navigation paused during secure input');
      const target = validateBrowserUrl(url);
      const page = await this.page(id);
      await this.goto(page, target);
      const title = await page.title();
      return core.store.put('browserTabs', {
        ...core.require<BrowserTab>('browserTabs', id),
        url: tab.ephemeral ? safeTabUrl(target) : target,
        title: tab.ephemeral ? 'Private popup' : title,
      });
    });
    core.handlers.set('browser.takeover', ({ id, takeover }) => {
      if (takeover) this.humanUse.add(id);
      else this.humanUse.delete(id);
      const tab = core.require<BrowserTab>('browserTabs', id);
      return core.store.put('browserTabs', { ...tab, takeover });
    });
    core.handlers.set('browser.view', async ({ id }) => {
      if (this.captureProtected.has(id))
        throw new PublicError('Capture paused during secure input');
      const epoch = this.captureEpoch.get(id) || 0;
      const page = await this.page(id);
      if (this.captureProtected.has(id))
        throw new PublicError('Capture paused during secure input');
      const image = await page.screenshot({ type: 'jpeg', quality: 70, timeout: 10000 });
      const title = await page.title();
      if (this.captureProtected.has(id) || epoch !== (this.captureEpoch.get(id) || 0))
        throw new PublicError('Capture invalidated by secure input');
      return {
        image: image.toString('base64'),
        width: 1200,
        height: 800,
        title,
        url: core.require<BrowserTab>('browserTabs', id).url,
      };
    });
    core.handlers.set('browser.snapshot', async ({ id }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      if (this.captureProtected.has(id))
        throw new PublicError('Capture paused during secure input');
      if (tab.takeover) throw new PublicError('You control this page. Agent inspection is paused.');
      const epoch = this.captureEpoch.get(id) || 0;
      const page = await this.page(id);
      if (core.require<BrowserTab>('browserTabs', id).takeover)
        throw new PublicError('You control this page. Agent inspection is paused.');
      const personUsing = () =>
        !!core.store.get<BrowserTab>('browserTabs', id)?.takeover ||
        this.humanUse.has(id) ||
        this.captureProtected.has(id) ||
        epoch !== (this.captureEpoch.get(id) || 0);
      const actor = currentActor();
      const canAct = ['chat', 'manage'].includes(agentAccessLevel(actor, tab.agentId));
      const consent = canAct ? await rejectConsent(page, personUsing) : 'inspection-only';
      const challenge = await inspectChallenge(page);
      const refs = await this.refs(page);
      if (core.require<BrowserTab>('browserTabs', id).takeover)
        throw new PublicError('You control this page. Agent inspection is paused.');
      if (this.captureProtected.has(id) || epoch !== (this.captureEpoch.get(id) || 0))
        throw new PublicError('Capture invalidated by secure input');
      return [
        ...refs,
        { ref: 'page-status', tag: 'status', text: challenge.status, consent, challenge },
      ];
    });
    for (const command of ['browser.action', 'browser.agentAction'])
      core.handlers.set(command, async (input) => {
        const tab = core.require<BrowserTab>('browserTabs', input.id);
        if (command === 'browser.action') this.humanUse.add(input.id);
        if (command === 'browser.agentAction' && tab.takeover)
          throw new PublicError('You control this page. Agent input is blocked.');
        if (command === 'browser.agentAction')
          this.assertAgentTab(tab, input.agentId || tab.agentId);
        const page = await this.page(input.id);
        if (command === 'browser.agentAction')
          this.assertAgentTab(
            core.require<BrowserTab>('browserTabs', input.id),
            input.agentId || tab.agentId,
          );
        if (
          command === 'browser.agentAction' &&
          core.require<BrowserTab>('browserTabs', input.id).takeover
        )
          throw new PublicError('You control this page. Agent input is blocked.');
        const target = input.ref ? page.locator(`[data-agentdesk-ref="${input.ref}"]`) : undefined;
        if (input.ref && (await target!.count()) !== 1)
          throw new PublicError('Stale element ref; take a new snapshot');
        if (
          command === 'browser.agentAction' &&
          ['click', 'type'].includes(input.kind) &&
          !input.ref
        )
          throw new PublicError('Agent action requires a current element ref');
        if (
          command === 'browser.agentAction' &&
          input.kind === 'type' &&
          target &&
          (await target.evaluate(
            (el: HTMLInputElement) =>
              el.type === 'password' ||
              /(otp|one-time|credit|card|cvv|secret)/i.test(
                [el.name, el.id, el.autocomplete].join(' '),
              ),
          ))
        )
          throw new PublicError('Protected field requires one-use host secure input');
        const recording =
          command === 'browser.action' &&
          !tab.ephemeral &&
          core.store.get<any>('browserRecordings', input.id);
        let recorded: any;
        if (recording?.recording) {
          assertRecordingHasRoom(recording);
          let selector: string | undefined;
          let recordedTarget = target;
          if (!recordedTarget && input.kind === 'type') recordedTarget = page.locator(':focus');
          if (
            !recordedTarget &&
            input.kind === 'click' &&
            input.x !== undefined &&
            input.y !== undefined
          ) {
            await page.evaluate(
              ({ x, y }) => {
                document
                  .querySelectorAll('[data-agentdesk-record-target]')
                  .forEach((el) => el.removeAttribute('data-agentdesk-record-target'));
                document
                  .elementFromPoint(x, y)
                  ?.setAttribute('data-agentdesk-record-target', 'yes');
              },
              { x: input.x, y: input.y },
            );
            recordedTarget = page.locator('[data-agentdesk-record-target=yes]');
          }
          if (recordedTarget && (await recordedTarget.count()) === 1)
            selector = await recordedTarget.evaluate((el) => {
              if (el.id) return '#' + CSS.escape(el.id);
              const parts: string[] = [];
              let p: Element | null = el;
              while (p && p.tagName !== 'HTML') {
                const sibs = [...p.parentElement!.children].filter((e) => e.tagName === p!.tagName);
                parts.unshift(
                  p.tagName.toLowerCase() + ':nth-of-type(' + (sibs.indexOf(p) + 1) + ')',
                );
                p = p.parentElement;
              }
              return parts.join(' > ');
            });
          recorded = {
            kind: input.kind,
            ...(selector ? { selector } : {}),
            ...(input.text !== undefined ? { text: input.text } : {}),
            ...(input.key ? { key: input.key } : {}),
            ...(input.x !== undefined ? { x: input.x } : {}),
            ...(input.y !== undefined ? { y: input.y } : {}),
          };
        }

        const recheck = () => {
          if (command === 'browser.agentAction')
            this.assertAgentTab(
              core.require<BrowserTab>('browserTabs', input.id),
              input.agentId || tab.agentId,
            );
        };
        recheck();
        if (input.kind === 'click') {
          if (target) await target.click({ timeout: 3000 });
          else if (input.x !== undefined && input.y !== undefined) {
            if (!coordinateAllowed(input.x) || !coordinateAllowed(input.y)) throw new PublicError('Click coordinates are out of range');
            await page.mouse.click(input.x, input.y);
          }
          else throw new PublicError('Click needs a ref or coordinates');
        }
        if (input.kind === 'type') {
          if (!typedTextAllowed(input.text || '')) throw new PublicError('Typed text is too long');
          if (target) {
            const safe = await target.evaluate(
              (el: any) =>
                !['password', 'hidden'].includes(el.type) &&
                !/(otp|one-time|credit|card|cvv|secret)/i.test(
                  [el.name, el.id, el.autocomplete].join(' '),
                ),
            );
            if (!safe) throw new PublicError('Sensitive fields require a secure native handoff');
            recheck();
            await target.fill(input.text || '', { timeout: 3000 });
          } else {
            const safe = await page.evaluate(() => {
              const el = document.activeElement as HTMLInputElement | null;
              return (
                !!el &&
                ['INPUT', 'TEXTAREA'].includes(el.tagName) &&
                !['password', 'hidden'].includes(el.type) &&
                !/(otp|one-time|credit|card|cvv|secret)/i.test(
                  [el.name, el.id, el.autocomplete].join(' '),
                )
              );
            });
            if (!safe)
              throw new PublicError(
                'Focus an ordinary text field first. Sensitive fields are blocked.',
              );
            recheck();
            await page.keyboard.insertText(input.text || '');
          }
        }
        if (input.kind === 'press') await page.keyboard.press(input.key || 'Enter');
        if (input.kind === 'back')
          await page.goBack({ waitUntil: 'domcontentloaded', timeout: 10000 });
        if (input.kind === 'forward')
          await page.goForward({ waitUntil: 'domcontentloaded', timeout: 10000 });
        if (input.kind === 'reload')
          await page.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
        if (input.kind === 'scroll') await page.mouse.wheel(0, input.y || 500);
        await page.waitForTimeout(120);
        const old = core.store.get<BrowserTab>('browserTabs', input.id);
        if (old)
          core.store.put('browserTabs', {
            ...old,
            url: old.ephemeral
              ? safeTabUrl(page.url())
              : page.url() === 'about:blank'
                ? old.url
                : page.url(),
            title: old.ephemeral ? 'Private popup' : await page.title(),
          });
        if (recorded)
          core.store.put('browserRecordings', {
            ...recording,
            steps: recordInteractiveStep(recording, recorded).steps,
          });
        return { ok: true };
      });
    // A stop must include every already accepted action, never resurrect an older recording.
    for (const name of ['browser.action', 'browser.agentAction', 'browser.teach']) {
      const handler = core.handlers.get(name)!;
      core.handlers.set(name, (input) => {
        const previous = this.actionTails.get(input.id) || Promise.resolve();
        const pending = previous.catch(() => {}).then(() => handler(input));
        this.actionTails.set(input.id, pending);
        return pending.finally(() => {
          if (this.actionTails.get(input.id) === pending) this.actionTails.delete(input.id);
        });
      });
    }
  }
  contextKey(agentId: string) {
    const mode = this.core.store.get<any>('browserSessionModes', agentId);
    return mode?.mode === 'shared'
      ? 'shared'
      : mode?.mode === 'named'
        ? 'profile:' + profileIdForName(mode.name)
        : agentId;
  }
  /** Storage keys for an agent's context: the partition key first, then the legacy name key for older saves. */
  profileStorageKeys(agentId: string): string[] {
    const mode = this.core.store.get<any>('browserSessionModes', agentId);
    const key = this.contextKey(agentId);
    if (mode?.mode !== 'named') return ['browser-profile-' + key];
    return ['browser-profile-' + key, 'browser-profile-profile:' + mode.name];
  }
  async replayProcedure(
    procedure: BrowserProcedure,
    tabId: string,
    values: Record<string, string>,
    agentDriven: boolean,
    reauthorize: () => void = () => {},
  ) {
    if (this.replayingTabs.has(tabId))
      throw new PublicError('A replay is already running on this tab');
    this.replayingTabs.set(tabId, reauthorize);
    try {
      return await this.runProcedure(procedure, tabId, values, agentDriven, reauthorize);
    } finally {
      this.replayingTabs.delete(tabId);
    }
  }
  private async runProcedure(
    procedure: BrowserProcedure,
    tabId: string,
    values: Record<string, string>,
    agentDriven: boolean,
    reauthorize: () => void,
  ) {
    const core = this.core,
      tab = core.require<BrowserTab>('browserTabs', tabId);
    const names = Object.keys(procedure.parameters);
    if (
      Object.keys(values).some((name) => !names.includes(name)) ||
      names.some((name) => !Object.hasOwn(values, name))
    )
      throw new PublicError('Provide exactly the reviewed procedure input parameters');
    if (agentDriven) {
      this.assertAgentTab(tab, tab.agentId);
      if (
        procedure.steps.some(
          (step) =>
            !['click', 'type', 'press', 'scroll'].includes(step.kind) ||
            (['click', 'type'].includes(step.kind) && !step.selector),
        )
      )
        throw new PublicError(
          'Agent replay needs reviewed selectors and click/type/press/scroll steps',
        );
    }
    reauthorize();
    await core.execute('browser.navigate', { id: tabId, url: procedure.url });
    await core.execute('browser.teach', { id: tabId, recording: false });
    for (let index = 0; index < procedure.steps.length; index++) {
      reauthorize();
      const step = procedure.steps[index],
        page = await this.page(tabId);
      if (agentDriven)
        this.assertAgentTab(core.require<BrowserTab>('browserTabs', tabId), tab.agentId);
      // Replaying a lesson is automation even when an owner starts it manually.
      if ((await inspectChallenge(page)).status !== 'cleared')
        throw new PublicError('Human check needs owner takeover before replay can continue');
      let ref: string | undefined;
      if (step.selector) {
        const target = page.locator(step.selector);
        if ((await target.count()) !== 1)
          throw new PublicError('Lesson target changed; review steps');
        await page
          .locator('[data-agentdesk-ref=e999999]')
          .evaluateAll((elements) =>
            elements.forEach((el) => el.removeAttribute('data-agentdesk-ref')),
          );
        await target.evaluate((el) => el.setAttribute('data-agentdesk-ref', 'e999999'));
        ref = 'e999999';
      }
      const parameter = names.find((name) => procedure.parameters[name] === index);
      const { selector, ...action } = step;
      reauthorize();
      await core.execute(agentDriven ? 'browser.agentAction' : 'browser.action', {
        ...action,
        id: tabId,
        ...(agentDriven ? { agentId: tab.agentId } : {}),
        ...(ref ? { ref } : {}),
        ...(parameter ? { text: values[parameter] } : {}),
      });
    }
    return { steps: procedure.steps.length };
  }
  assertAgentTab(tab: BrowserTab, agentId: string) {
    if (tab.agentId !== agentId) throw new PublicError('Tab owner mismatch');
    this.replayingTabs.get(tab.id)?.();
    if (tab.takeover || this.captureProtected.has(tab.id))
      throw new PublicError('You control this page. Agent input is blocked.');
    const focus = this.core.store.get<any>('browserFocus', agentId);
    if (focus && focus.tabId !== tab.id)
      throw new PublicError('Focus changed; choose the active tab');
  }
  async unloadIdle(now = Date.now(), idle = idleThresholdMs(this.underPressure())) {
    const tabs = [...this.pages.keys()].flatMap((id) => {
      const tab = this.core.store.get<BrowserTab>('browserTabs', id);
      if (!tab) return [];
      return [
        {
          id,
          lastUsed: this.lastUsed.get(id) || now,
          takeover: !!tab.takeover,
          captureProtected: this.captureProtected.has(id),
        },
      ];
    });
    for (const id of reapCandidates(tabs, now, idle)) {
      const page = this.pages.get(id);
      if (!page) continue;
      await page.close();
      this.pages.delete(id);
      this.lastUsed.delete(id);
      this.core.trace('browser.idle-unloaded', id);
    }
  }
  async launch() {
    assertSpawnAllowed();
    if (this.browser?.isConnected()) return this.browser;
    if (this.launching) return this.launching;
    this.launching = (async () => {
      try {
        const { chromium: playwright } = await import('playwright-core');
        const { chromiumOptions } = await import('./chromium');
        const options = await chromiumOptions();
        // No raw Chromium egress: routed resources use the DNS-pinned Node transport below.
        this.browser = await playwright.launch({
          ...options,
          proxy: { server: 'http://127.0.0.1:9', bypass: '<-loopback>' },
          args: [
            ...options.args,
            '--disable-quic',
            '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
          ],
        });
        return this.browser;
      } catch {
        throw new PublicError(
          'Chromium could not start. Install the optional browser runtime and retry.',
        );
      } finally {
        this.launching = undefined;
      }
    })();
    return this.launching;
  }

  async page(id: string): Promise<Page> {
    if (this.closed) throw new PublicError('Browser is shutting down');
    this.lastUsed.set(id, Date.now());
    const pending = this.pending.get(id);
    if (pending) return pending;
    const promise = this.createPage(id).finally(() => this.pending.delete(id));
    this.pending.set(id, promise);
    return promise;
  }
  async context(agentId: string): Promise<BrowserContext> {
    const owner = agentId;
    const storedState = this.profileStorageKeys(owner)
      .map((k) => this.secrets?.get(k))
      .find((v) => !!v);
    agentId = this.contextKey(agentId);
    const existing = this.contexts.get(agentId);
    if (existing) return existing;
    const pending = this.pendingContexts.get(agentId);
    if (pending) return pending;
    const promise = (async () => {
      const browser = await this.launch();
      const context = await browser.newContext({
        ...(storedState ? { storageState: JSON.parse(storedState) } : {}),
        viewport: { width: 1200, height: 800 },
        acceptDownloads: true,
        serviceWorkers: 'block',
      });
      await context.routeWebSocket('**/*', (socket) => socket.close());
      await context.route('**/*', async (route) => {
        try {
          const request = route.request();
          const body = request.postDataBuffer();
          if (body && body.length > 1000000) throw new PublicError('Browser upload too large');
          const headersIn = await request.allHeaders();
          for (const key of [
            'host',
            'connection',
            'content-length',
            'transfer-encoding',
            'accept-encoding',
          ])
            delete headersIn[key];
          const response = await publicFetch(
            request.url(),
            {
              method: request.method(),
              headers: headersIn,
              body: body ? new Uint8Array(body) : undefined,
              signal: AbortSignal.timeout(15000),
            },
            true,
          );
          const reader = response.body?.getReader();
          const chunks: Buffer[] = [];
          let size = 0;
          try {
            if (reader)
              while (true) {
                const value = await reader.read();
                if (value.done) break;
                size += value.value.length;
                if (size > 8000000) throw new PublicError('Browser resource too large');
                chunks.push(Buffer.from(value.value));
              }
          } finally {
            await reader?.cancel();
          }
          const headers = Object.fromEntries(response.headers);
          delete headers['content-encoding'];
          delete headers['content-length'];
          await route.fulfill({ status: response.status, headers, body: Buffer.concat(chunks) });
        } catch {
          await route.abort('blockedbyclient').catch(() => {});
        }
      });
      if (this.closed || !this.core.store.get('agents', agentId)) {
        await context.close();
        throw new PublicError('Agent is no longer available');
      }
      this.contexts.set(agentId, context);
      context.on('close', () => {
        if (this.contexts.get(agentId) === context) {
          this.contexts.delete(agentId);
          this.privateContexts.delete(agentId);
        }
      });
      return context;
    })().finally(() => this.pendingContexts.delete(agentId));
    this.pendingContexts.set(agentId, promise);
    return promise;
  }
  private async createPage(id: string) {
    const tab = this.core.require<BrowserTab>('browserTabs', id);
    const existing = this.pages.get(id);
    if (existing && !existing.isClosed()) return existing;
    const context = await this.context(tab.agentId);
    this.core.require('browserTabs', id);
    const page = await context.newPage();
    page.on('dialog', (dialog) => void dialog.dismiss());
    attachDownloads(page, {
      policy: this.downloads,
      destination: join(this.core.store.dir, 'Agents', tab.agentId, 'downloads'),
      trace: (event, detail) => this.core.trace(event, detail),
    });
    this.managePopup(page, id, tab.agentId);
    this.pages.set(id, page);
    await this.goto(page, tab.url);
    const latest = this.core.store.get<BrowserTab>('browserTabs', id);
    if (!latest) {
      await page.close();
      throw new PublicError('Browser tab was closed');
    }
    this.core.store.put('browserTabs', { ...latest, title: await page.title() });
    return page;
  }
  private managePopup(page: Page, openerId: string, agentId: string) {
    page.on('popup', (popup) => {
      if (this.closed || !this.core.store.get('browserTabs', openerId)) {
        void popup.close();
        return;
      }
      this.privateContexts.add(this.contextKey(agentId));
      if (
        this.core.store.all<BrowserTab>('browserTabs').filter((t) => t.agentId === agentId)
          .length >= 10
      ) {
        void popup.close().catch(() => {});
        return;
      }
      const id = uid('tab');
      const opener = this.core.require<BrowserTab>('browserTabs', openerId);
      this.core.store.put('browserTabs', {
        id,
        agentId,
        openerId,
        ephemeral: true,
        url: safeTabUrl(popup.url()),
        title: 'Private popup',
        takeover: true,
      });
      this.pages.set(id, popup);
      popup.on('dialog', (dialog) => void dialog.dismiss());
      popup.on('framenavigated', (frame) => {
        if (frame !== popup.mainFrame()) return;
        const tab = this.core.store.get<BrowserTab>('browserTabs', id);
        if (tab) this.core.store.put('browserTabs', { ...tab, url: safeTabUrl(frame.url()) });
        this.core.changed();
      });
      popup.on('close', () => {
        this.pages.delete(id);
        this.core.store.remove('browserTabs', id);
        this.core.changed();
      });
      this.managePopup(popup, id, agentId);
      this.core.changed();
    });
  }
  async goto(page: Page, url: string) {
    if (url === 'agentdesk://welcome') await page.setContent(welcome);
    else {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
      } catch {
        throw new PublicError(
          'This page could not be reached. The host network may restrict this address.',
        );
      }
    }
  }
  async refs(page: Page) {
    const generation = ++this.referenceGeneration * 1000;
    await page
      .locator('[data-agentdesk-ref]')
      .evaluateAll((elements) =>
        elements.forEach((el) => el.removeAttribute('data-agentdesk-ref')),
      );
    return page.locator('a,button,input,textarea,select,h1,h2,p').evaluateAll(
      (elements, generation) =>
        elements.slice(0, 200).map((el, index) => {
          const ref = `e${generation + index}`;
          el.setAttribute('data-agentdesk-ref', ref);
          const input = el as HTMLInputElement;
          const sensitive =
            ['password', 'hidden'].includes(input.type) ||
            /(otp|one-time|credit|card|cvv|secret)/i.test(
              [input.name, input.id, input.autocomplete].join(' '),
            );
          return {
            ref,
            tag: el.tagName.toLowerCase(),
            text: sensitive
              ? '[protected field]'
              : (
                  el.textContent ||
                  el.getAttribute('placeholder') ||
                  el.getAttribute('aria-label') ||
                  ''
                )
                  .trim()
                  .slice(0, 300),
          };
        }),
      generation,
    );
  }
  async close() {
    this.closed = true;
    clearInterval(this.idleTimer);
    this.core.events.off('change', this.cleanup);
    if (this.launching) await this.launching.catch(() => {});
    await this.browser?.close();
    this.pages.clear();
    this.contexts.clear();
  }
}
const welcome = readFileSync(
  new URL('../src/assets/browser-playground.html', import.meta.url),
  'utf8',
).replace('{{tokens}}', readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8'));
