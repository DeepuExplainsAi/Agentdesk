import type { Page } from 'playwright-core';
export type ChallengeState = 'cleared' | 'checking' | 'needs-user' | 'blocked';
// AUD-04-067: HTTP 403 and bot-protection or access-denied block pages are 'blocked'. A human check stays 'needs-user'.
export function challengeState(text: string, interactive: boolean, httpStatus?: number): ChallengeState {
  if (
    /verify (?:you are|you're) human|complete the security check|unusual traffic|human verification|solve the puzzle/i.test(
      text,
    )
  )
    return 'needs-user';
  if (
    httpStatus === 403 ||
    /bot protection|access denied|request blocked|you have been blocked/i.test(text)
  )
    return 'blocked';
  if (
    /checking your browser|verifying your browser|security check in progress|please wait.*verification/i.test(
      text,
    )
  )
    return 'checking';
  return interactive ? 'needs-user' : 'cleared';
}
export function safeTabUrl(raw: string) {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) return 'about:blank';
    return url.origin + url.pathname;
  } catch {
    return 'about:blank';
  }
}
/** Deliberately narrow allowlist: ambiguous close/save/continue and every accept action are excluded. */
export const rejectButton =
  /^(reject all(?: cookies)?|reject optional cookies|decline(?: all| optional cookies)?|deny all|continue without accepting)$/i;
export async function rejectConsent(page: Page, personUsing: () => boolean) {
  if (personUsing()) return { rejected: false, reason: 'person-using-tab' };
  const buttons = page
    .locator(
      '[role="dialog"], [aria-label*="cookie" i], [id*="consent" i], [class*="consent" i], [id*="cookie" i], [class*="cookie" i]',
    )
    .filter({ hasText: /cookie|consent|privacy/i })
    .getByRole('button', { name: rejectButton, exact: true });
  for (let i = 0; i < (await buttons.count()); i++) {
    const button = buttons.nth(i);
    if (!(await button.isVisible()) || !(await button.isEnabled())) continue;
    if (personUsing()) return { rejected: false, reason: 'person-using-tab' };
    await button.click({ timeout: 1000 });
    return { rejected: true, reason: 'visible-reject-button' };
  }
  return { rejected: false, reason: 'no-visible-reject-button' };
}
export async function inspectChallenge(page: Page) {
  const text = await page
    .locator('body')
    .innerText({ timeout: 3000 })
    .catch(() => '');
  const visibleChallenge = page.locator(
    'iframe[title*="challenge" i], iframe[title*="verification" i], [data-human-challenge]',
  );
  let interactive = false;
  for (let i = 0; i < (await visibleChallenge.count()); i++)
    if (await visibleChallenge.nth(i).isVisible()) interactive = true;
  const status = challengeState(text, interactive);
  return {
    status,
    takeoverSuggested: status === 'needs-user',
    suggestion:
      status === 'needs-user' ? 'Take over this tab to complete the check yourself.' : undefined,
    autoSolved: false,
  };
}
