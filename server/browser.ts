import type { Secrets } from './secrets';
import { currentActor } from './request-context';
import { assertSpawnAllowed } from './safe-mode';
import { publicFetch } from './network-policy';
import { PublicError } from './public-error';
import { readFileSync } from 'node:fs';
import type { Browser, Page, BrowserContext } from 'playwright-core';
import type { Core } from './core';
import { uid } from './core';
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
export class BrowserService {
  cleanup: () => void;
  browser?: Browser;
  launching?: Promise<Browser>;
  pages = new Map<string, Page>();
  contexts = new Map<string, BrowserContext>();
  pending = new Map<string, Promise<Page>>();
  pendingContexts = new Map<string, Promise<BrowserContext>>();
  closed = false;
  constructor(
    readonly core: Core,
    readonly secrets?: Secrets,
  ) {
    this.cleanup = () => {
      for (const [id, page] of this.pages)
        if (!core.store.get('browserTabs', id)) {
          void page.close().catch(() => {});
          this.pages.delete(id);
        }
      for (const [id, context] of this.contexts)
        if (!core.store.get('agents', id)) {
          void context.close().catch(() => {});
          this.contexts.delete(id);
        }
    };
    core.events.on('change', this.cleanup);
    core.handlers.set('browser.profile', async ({ agentId, action }) => {
      if (currentActor() && currentActor()!.role !== 'owner')
        throw new PublicError('Owner role required');
      core.require('agents', agentId);
      const key = 'browser-profile-' + agentId;
      if (action === 'save') {
        if (!this.secrets) throw new PublicError('Secret storage unavailable');
        this.secrets.set(key, JSON.stringify(await (await this.context(agentId)).storageState()));
      }
      if (action === 'delete') this.secrets?.remove(key);
      if (action === 'restore') {
        await this.contexts.get(agentId)?.close();
        this.contexts.delete(agentId);
        for (const [id, page] of this.pages) {
          if (core.store.get<BrowserTab>('browserTabs', id)?.agentId === agentId) {
            await page.close().catch(() => {});
            this.pages.delete(id);
          }
        }
      }
      return { saved: !!this.secrets?.get(key) };
    });
    core.handlers.set('browser.teach', ({ id, recording }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      const old = core.store.get<any>('browserRecordings', id);
      return core.store.put('browserRecordings', {
        id,
        agentId: tab.agentId,
        url: tab.url,
        recording,
        steps: recording ? [] : old?.steps || [],
      });
    });
    core.handlers.set('browser.lessons', ({ agentId }) =>
      core.store.all<any>('browserLessons').filter((l) => l.agentId === agentId),
    );
    core.handlers.set('browser.lesson', async (input) => {
      const tab = core.require<BrowserTab>('browserTabs', input.tabId);
      if (tab.agentId !== input.agentId) throw new PublicError('Lesson agent mismatch');
      const recording = core.store.get<any>('browserRecordings', input.tabId);
      const id = input.id || uid('lesson');
      const old = input.id ? core.require<any>('browserLessons', id) : undefined;
      if (old && old.agentId !== input.agentId)
        throw new PublicError('Lesson belongs to another agent');
      const row = core.store.put('browserLessons', {
        ...input,
        id,
        url: recording?.url || tab.url,
      });
      if (!old) {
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
      return row;
    });
    core.handlers.set('browser.replay', async ({ id, tabId }) => {
      const lesson = core.require<any>('browserLessons', id),
        tab = core.require<BrowserTab>('browserTabs', tabId);
      if (tab.agentId !== lesson.agentId) throw new PublicError('Lesson agent mismatch');
      await core.execute('browser.navigate', { id: tabId, url: lesson.url });
      await core.execute('browser.teach', { id: tabId, recording: false });
      for (const step of lesson.steps) {
        let ref: string | undefined;
        if (step.selector) {
          const page = await this.page(tabId);
          const target = page.locator(step.selector);
          if ((await target.count()) !== 1)
            throw new PublicError('Lesson target changed; review steps');
          await page
            .locator('[data-agentdesk-ref="e999999"]')
            .evaluateAll((els) => els.forEach((el) => el.removeAttribute('data-agentdesk-ref')));
          await target.evaluate((el) => el.setAttribute('data-agentdesk-ref', 'e999999'));
          ref = 'e999999';
        }
        const { selector, ...action } = step;
        await core.execute('browser.action', { ...action, id: tabId, ...(ref ? { ref } : {}) });
      }
      return { steps: lesson.steps.length };
    });
    core.handlers.set('browser.open', async ({ agentId, url }) => {
      core.require('agents', agentId);
      if (
        core.store.all<BrowserTab>('browserTabs').filter((t) => t.agentId === agentId).length >= 10
      )
        throw new PublicError('Up to 10 browser tabs per agent');
      const tab = {
        id: uid('tab'),
        agentId,
        url: validateBrowserUrl(url),
        title: 'New page',
        takeover: false,
      };
      core.store.put('browserTabs', tab);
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
      const target = validateBrowserUrl(url);
      const page = await this.page(id);
      await this.goto(page, target);
      const title = await page.title();
      return core.store.put('browserTabs', {
        ...core.require<BrowserTab>('browserTabs', id),
        url: target,
        title,
      });
    });
    core.handlers.set('browser.takeover', ({ id, takeover }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      return core.store.put('browserTabs', { ...tab, takeover });
    });
    core.handlers.set('browser.view', async ({ id }) => {
      const page = await this.page(id);
      return {
        image: (await page.screenshot({ type: 'jpeg', quality: 70, timeout: 10000 })).toString(
          'base64',
        ),
        width: 1200,
        height: 800,
        title: await page.title(),
        url: core.require<BrowserTab>('browserTabs', id).url,
      };
    });
    core.handlers.set('browser.snapshot', async ({ id }) => {
      const tab = core.require<BrowserTab>('browserTabs', id);
      if (tab.takeover) throw new PublicError('You control this page. Agent inspection is paused.');
      const page = await this.page(id);
      if (core.require<BrowserTab>('browserTabs', id).takeover)
        throw new PublicError('You control this page. Agent inspection is paused.');
      return this.refs(page);
    });
    for (const command of ['browser.action', 'browser.agentAction'])
      core.handlers.set(command, async (input) => {
        const tab = core.require<BrowserTab>('browserTabs', input.id);
        if (command === 'browser.agentAction' && tab.takeover)
          throw new PublicError('You control this page. Agent input is blocked.');
        const page = await this.page(input.id);
        if (
          command === 'browser.agentAction' &&
          core.require<BrowserTab>('browserTabs', input.id).takeover
        )
          throw new PublicError('You control this page. Agent input is blocked.');
        const target = input.ref ? page.locator(`[data-agentdesk-ref="${input.ref}"]`) : undefined;
        const recording =
          command === 'browser.action' && core.store.get<any>('browserRecordings', input.id);
        let recorded: any;
        if (recording?.recording) {
          if (recording.steps.length >= 100) throw new PublicError('Recording limit reached');
          let selector: string | undefined;
          if (target)
            selector = await target.evaluate((el) => {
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

        if (input.kind === 'click') {
          if (target) await target.click({ timeout: 3000 });
          else if (input.x !== undefined && input.y !== undefined)
            await page.mouse.click(input.x, input.y);
          else throw new PublicError('Click needs a ref or coordinates');
        }
        if (input.kind === 'type') {
          if (target) {
            const safe = await target.evaluate(
              (el: any) =>
                !['password', 'hidden'].includes(el.type) &&
                !/(otp|one-time|credit|card|cvv|secret)/i.test(
                  [el.name, el.id, el.autocomplete].join(' '),
                ),
            );
            if (!safe) throw new PublicError('Sensitive fields require a secure native handoff');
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
            url: page.url() === 'about:blank' ? old.url : page.url(),
            title: await page.title(),
          });
        if (recorded)
          core.store.put('browserRecordings', {
            ...recording,
            steps: [...recording.steps, recorded],
          });
        return { ok: true };
      });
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
          'Chromium could not start. Install the optional browser runtime; native browser features are coming soon.',
        );
      } finally {
        this.launching = undefined;
      }
    })();
    return this.launching;
  }

  async page(id: string): Promise<Page> {
    if (this.closed) throw new PublicError('Browser is shutting down');
    const pending = this.pending.get(id);
    if (pending) return pending;
    const promise = this.createPage(id).finally(() => this.pending.delete(id));
    this.pending.set(id, promise);
    return promise;
  }
  async context(agentId: string): Promise<BrowserContext> {
    const existing = this.contexts.get(agentId);
    if (existing) return existing;
    const pending = this.pendingContexts.get(agentId);
    if (pending) return pending;
    const promise = (async () => {
      const browser = await this.launch();
      const context = await browser.newContext({
        ...(this.secrets?.get('browser-profile-' + agentId)
          ? { storageState: JSON.parse(this.secrets.get('browser-profile-' + agentId)!) }
          : {}),
        viewport: { width: 1200, height: 800 },
        acceptDownloads: false,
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
    page.on('popup', (popup) => void popup.close());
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
    return page.locator('a,button,input,textarea,select,h1,h2,p').evaluateAll((elements) =>
      elements.slice(0, 200).map((el, index) => {
        const ref = `e${index}`;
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
    );
  }
  async close() {
    this.closed = true;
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
