import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { BrowserService } from '../server/browser';

// Spec file 01, section 7 (Protected Secret State, row 22): while a tab holds unsubmitted secret input, the tab
// cannot navigate (browser.navigate) or replay a lesson (browser.replay). The refusal happens before any page opens.
async function fixture() {
  const core = new Core(new Store(mkdtempSync(join(tmpdir(), 'agentdesk-protected-nav-'))));
  const secrets = new Secrets(core.store);
  const browser = new BrowserService(core, secrets);
  const agentId = (await core.execute('agent.create', { name: 'Protected' })).id;
  core.store.put('browserTabs', { id: 'tab-protected', agentId, url: 'https://fixture.invalid/login', takeover: false });
  core.store.put('browserLessons', {
    id: 'lesson-protected',
    agentId,
    url: 'https://fixture.invalid/login',
    steps: [],
    parameters: {},
  });
  return { core, browser };
}

it('refuses browser.navigate on a tab that holds unsubmitted secret input', async () => {
  const { core, browser } = await fixture();
  browser.captureProtected.add('tab-protected');
  await expect(
    core.execute('browser.navigate', { id: 'tab-protected', url: 'https://fixture.invalid/next' }),
  ).rejects.toThrow('Navigation paused during secure input');
});

it('refuses browser.replay on a tab that holds unsubmitted secret input', async () => {
  const { core, browser } = await fixture();
  browser.captureProtected.add('tab-protected');
  await expect(
    core.execute('browser.replay', { id: 'lesson-protected', tabId: 'tab-protected', values: {} }),
  ).rejects.toThrow('Replay paused during secure input');
});
