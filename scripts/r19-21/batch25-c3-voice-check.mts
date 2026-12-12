// Batch 25 C3 (voice): Spoken replies voice, Listen and Stop need an installed speech voice.
// State 1 (no voices on this device): all three are disabled and show one reason in place.
// State 2 (a voice appears, voiceschanged fires): all three are enabled, and Listen calls speak().
// Usage: npx tsx scripts/r19-21/batch25-c3-voice-check.mts <1440|390> <tag>
import { mkdirSync, appendFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumOptions } from '../../server/chromium';
import { startStack, freshOwner, openSettings } from './harness.mts';

const width = Number(process.argv[2] || 390);
const tag = process.argv[3] || 'run';
const height = width === 390 ? 844 : 900;
const shots = 'artifacts/r19-21/screens';
const notes = 'artifacts/r19-21/notes/batch25-c3-voice.md';
mkdirSync(shots, { recursive: true });
mkdirSync('artifacts/r19-21/notes', { recursive: true });
const say = (line: string) => {
  console.log(line);
  appendFileSync(notes, line + '\n');
};
const REASON = 'This device has no speech voices installed.';

const stack = await startStack();
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
let ok = false;
try {
  browser = await chromium.launch(await chromiumOptions());
  const { page } = await freshOwner(browser, stack.webUrl, { width, height });
  await openSettings(page);
  await page
    .locator('.settings-layout nav button')
    .filter({ hasText: /^Voice$/ })
    .first()
    .click({ timeout: 8000 });
  await page.waitForTimeout(500);
  const state = () =>
    page.evaluate(`(() => {
      const sel = document.querySelector('select[aria-label="Spoken replies voice"]');
      const listen = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Listen');
      const stop = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Stop');
      const reason = [...document.querySelectorAll('.soon-reason')].filter((e) => e.textContent.trim() === ${JSON.stringify(REASON)}).length;
      return {
        selectDisabled: sel ? sel.disabled : null,
        listenDisabled: listen ? listen.disabled : null,
        stopDisabled: stop ? stop.disabled : null,
        reasonCount: reason,
      };
    })()`) as Promise<{
      selectDisabled: boolean | null;
      listenDisabled: boolean | null;
      stopDisabled: boolean | null;
      reasonCount: number;
    }>;
  const s1 = await state();
  say(`${width} ${tag} no-voices: ${JSON.stringify(s1)}`);
  const s1ok =
    s1.selectDisabled === true &&
    s1.listenDisabled === true &&
    s1.stopDisabled === true &&
    s1.reasonCount >= 1;
  await page.screenshot({ path: `${shots}/batch25-c3-voice-no-voices-${width}-${tag}.png` });

  // State 2: a voice appears. Stub the speech API on the page, then fire voiceschanged.
  await page.evaluate(`(() => {
    window.__spoken = [];
    const fake = [{ voiceURI: 'fake-voice', name: 'Fake voice', lang: 'en-US', default: true, localService: true }];
    speechSynthesis.getVoices = () => fake;
    speechSynthesis.speak = (u) => { window.__spoken.push(u.text); };
    speechSynthesis.cancel = () => {};
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
  })()`);
  await page.waitForTimeout(400);
  const s2 = await state();
  say(`${width} ${tag} with-voice: ${JSON.stringify(s2)}`);
  let spoke = false;
  if (s2.listenDisabled === false) {
    await page.getByRole('button', { name: 'Listen', exact: true }).first().click();
    await page.waitForTimeout(300);
    spoke = ((await page.evaluate('window.__spoken.length')) as number) === 1;
  }
  say(`${width} ${tag} listen spoke: ${spoke}`);
  const s2ok =
    s2.selectDisabled === false &&
    s2.listenDisabled === false &&
    s2.stopDisabled === false &&
    spoke;
  await page.screenshot({ path: `${shots}/batch25-c3-voice-with-voice-${width}-${tag}.png` });
  ok = s1ok && s2ok;
  say(`${width} ${tag} result: ${ok ? 'PASS' : 'FAIL'}`);
} catch (error) {
  say(`${width} ${tag} error: ${(error as Error).message}`);
} finally {
  await browser?.close().catch(() => {});
  await stack.stop();
}
process.exit(ok ? 0 : 1);
