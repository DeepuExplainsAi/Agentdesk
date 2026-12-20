import { currentActor } from './request-context';
import { PublicError } from './public-error';
import { isSecureInputUrl, secureFormProblem, urlCarriesSecret } from './secure-input';
import { uid } from './core';
import type { BrowserService } from './browser';
import type { BrowserTab } from '../shared/types';
/** Secret values exist only in this host-side call stack, never in tool/snapshot/trace results. */
export function registerBrowserLogin(browser: BrowserService) {
  const core = browser.core;
  const challenges = new Map<string, { input: any; expires: number }>();
  const attempted = new Set<string>();
  const owner = () => {
    if (currentActor() && currentActor()!.role !== 'owner')
      throw new PublicError('Owner role required for secure input');
  };
  const fill = async (input: any, value: string, username = '') => {
    owner();
    const tab = core.require<BrowserTab>('browserTabs', input.id);
    if (tab.takeover) throw new PublicError('Hand control back before secure input');
    if (attempted.has(input.id))
      throw new PublicError('No secret retry; take over and complete this login manually');
    const page = await browser.page(input.id),
      origin = new URL(page.url()).origin;
    if (input.expectedOrigin && input.expectedOrigin !== origin)
      throw new PublicError('Login origin changed; request new host approval');
    if (!isSecureInputUrl(page.url()))
      throw new PublicError('Secure input requires an https page');
    if (
      await page
        .locator('[autocomplete*="webauthn"],iframe[src*="captcha"],[class*="captcha"]')
        .count()
    ) {
      core.store.put('browserTabs', { ...tab, takeover: true });
      return { takeoverRequired: true };
    }
    const password = page.locator(`[data-agentdesk-ref="${input.passwordRef}"]`),
      submit = page.locator(`[data-agentdesk-ref="${input.submitRef}"]`);
    if (
      (await password.count()) !== 1 ||
      (await submit.count()) !== 1 ||
      !(await password.evaluate((el: any) => el.tagName === 'INPUT' && el.type === 'password'))
    )
      throw new PublicError('Stale or non-password login ref');
    // Vault Injection Rules checks (2) and (3): top-level frame and a non-GET form.
    const facts = await password.evaluate((el: any) => ({
      inTopFrame: el.ownerDocument.defaultView === el.ownerDocument.defaultView.top,
      method: el.form ? String(el.form.method || '') : '',
    }));
    const formProblem = secureFormProblem(facts);
    if (formProblem) throw new PublicError(formProblem);
    // Re-check after awaited DOM validation: concurrent approvals must not both submit.
    if (attempted.has(input.id))
      throw new PublicError('No secret retry; take over and complete this login manually');
    attempted.add(input.id);
    browser.captureEpoch.set(input.id, (browser.captureEpoch.get(input.id) || 0) + 1);
    browser.captureProtected.add(input.id);
    core.trace('secret.capture-paused', input.id);
    let safe = false;
    // Protected Secret State (row 22): navigations carrying the secret are aborted until the page is scanned clean.
    const secretsInFlight = [value, username].filter((s) => s.length > 0);
    const guard = (route: any) =>
      urlCarriesSecret(route.request().url(), secretsInFlight) ? route.abort() : route.continue();
    await page.route('**/*', guard);
    try {
      if (input.usernameRef && username) {
        const field = page.locator(`[data-agentdesk-ref="${input.usernameRef}"]`);
        if ((await field.count()) !== 1) throw new PublicError('Stale username ref');
        await field.fill(username);
      }
      if (
        new URL(page.url()).origin !== origin ||
        core.require<BrowserTab>('browserTabs', input.id).takeover
      )
        throw new PublicError('Login ownership or origin changed');
      await password.fill(value);
      core.trace('secret.host-filled', input.id);
      if (
        new URL(page.url()).origin !== origin ||
        core.require<BrowserTab>('browserTabs', input.id).takeover
      )
        throw new PublicError('Login ownership or origin changed before submit');
      await submit.click({ timeout: 5000 });
      core.trace('secret.submitted-once', input.id);
    } finally {
      await page
        .locator('input[type=password]')
        .evaluateAll((elements) =>
          elements.forEach((el: any) => {
            el.value = '';
          }),
        )
        .catch(() => {});
      core.trace('secret.field-cleared', input.id);
      safe = !(await page
        .evaluate(
          (secret) =>
            document.documentElement.outerHTML.includes(secret) ||
            document.body.innerText.includes(secret) ||
            location.href.includes(secret) ||
            [
              ...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
                'input,textarea',
              ),
            ].some((el) => el.value.includes(secret)),
          value,
        )
        .catch(() => true));
      core.trace('secret.page-scanned', input.id, safe ? 'clear' : 'capture-blocked');
      if (safe) browser.captureProtected.delete(input.id);
      if (safe) await page.unroute('**/*', guard).catch(() => {});
    }
    return { submitted: true, captureAllowed: safe };
  };
  core.handlers.set('browser.loginRequests', () => {
    owner();
    return [...challenges]
      .filter(([, row]) => row.expires > Date.now() && core.store.get('browserTabs', row.input.id))
      .map(([id, row]) => ({
        id,
        tabId: row.input.id,
        origin: row.input.expectedOrigin,
      }));
  });
  core.handlers.set('browser.login', async (input) => {
    const tab = core.require<BrowserTab>('browserTabs', input.id);
    if (!input.vaultId) {
      for (const [id, row] of challenges)
        if (row.expires < Date.now() || !core.store.get('browserTabs', row.input.id))
          challenges.delete(id);
      if (challenges.size >= 10)
        throw new PublicError('Complete or expire the existing secure input requests');
      const requestId = uid('secure-input');
      const page = await browser.page(input.id);
      if (tab.takeover || browser.captureProtected.has(tab.id))
        throw new PublicError('Owner takeover blocks login requests');
      const expectedOrigin = new URL(page.url()).origin;
      if (!isSecureInputUrl(page.url()))
        throw new PublicError('Secure input requires an https page');
      challenges.set(requestId, {
        input: { ...input, expectedOrigin },
        expires: Date.now() + 120000,
      });
      return {
        secureInputRequired: true,
        requestId,
        tabId: tab.id,
        origin: new URL(tab.url).origin,
      };
    }
    owner();
    const item = core.require<any>('vaultMetadata', input.vaultId);
    if (!item.website || new URL(item.website).origin !== new URL(tab.url).origin)
      throw new PublicError('Saved login is not for this exact site');
    const saved = JSON.parse(browser.secrets?.get(input.vaultId) || '{}');
    if (!saved.secret) throw new PublicError('Saved login unavailable');
    return fill(
      { ...input, expectedOrigin: new URL(item.website).origin },
      saved.secret,
      item.username,
    );
  });
  core.handlers.set('browser.secureInput', async ({ id, secret, vaultId }) => {
    owner();
    const row = challenges.get(id);
    challenges.delete(id);
    if (!row || row.expires < Date.now())
      throw new PublicError('Secure input expired or already used');
    if (vaultId) {
      const item = core.require<any>('vaultMetadata', vaultId);
      if (item.kind !== 'login' || new URL(item.website).origin !== row.input.expectedOrigin)
        throw new PublicError('Saved login is not for this exact site');
      const saved = JSON.parse(browser.secrets?.get(vaultId) || '{}');
      if (!saved.secret) throw new PublicError('Saved login unavailable');
      return fill(row.input, saved.secret, item.username);
    }
    return fill(row.input, secret);
  });
}
