import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { BrowserService } from '../server/browser';
import { Routines } from '../server/routines';
import { registerKnowledge } from '../server/knowledge';
import { executeAgentTool } from '../server/agent-tools';
import { parseProcedure } from '../shared/browser-teaching';
function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/browser-teaching-'))));
}
const html =
  '<!doctype html><title>Local teaching fixture</title><form onsubmit="event.preventDefault();document.querySelector(\'output\').textContent=document.querySelector(\'input\').value"><input id="query"><button>Search</button><output></output></form>';
it('records real owner coordinates and focused typing, attaches a durable summary, and learns/replays a parameterized skill through actual agent tools', async () => {
  const core = workspace(),
    secrets = new Secrets(core.store),
    routines = new Routines(core),
    browser = new BrowserService(core, secrets);
  registerKnowledge(core, secrets);
  try {
    const agent = await core.execute('agent.create', { name: 'Teacher' }),
      tab = await core.execute('browser.open', { agentId: agent.id });
    const page = await browser.page(tab.id);
    await page.route('https://teaching.example.test/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: html }),
    );
    await core.execute('browser.navigate', {
      id: tab.id,
      url: 'https://teaching.example.test/search',
    });
    const thread = await core.execute('thread.create', {
      agentId: agent.id,
      name: 'Teaching thread',
    });
    await core.execute('browser.teach', { id: tab.id, recording: true, conversationId: thread.id });
    const started = core.require<import('../shared/types').BrowserTab>(
      'browserTabs',
      tab.id,
    ).recordingStartedAt;
    expect(started).toEqual(expect.any(Number));
    const persisted = new Store(core.store.dir);
    try {
      expect(
        persisted.get<import('../shared/types').BrowserTab>('browserTabs', tab.id)
          ?.recordingStartedAt,
      ).toBe(started);
    } finally {
      persisted.close();
    }
    const box = (await page.locator('#query').boundingBox())!;
    await core.execute('browser.action', { id: tab.id, kind: 'click', x: box.x + 5, y: box.y + 5 });
    await core.execute('browser.action', { id: tab.id, kind: 'type', text: 'first input' });
    const pressing = core.execute('browser.action', { id: tab.id, kind: 'press', key: 'Enter' });
    const stopping = core.execute('browser.teach', { id: tab.id, recording: false });
    await pressing;
    const recording = await stopping;
    expect(
      core.require<import('../shared/types').BrowserTab>('browserTabs', tab.id).recordingStartedAt,
    ).toBeUndefined();
    expect(recording.steps).toHaveLength(3);
    expect(core.store.get<{ recording: boolean }>('browserRecordings', tab.id)?.recording).toBe(
      false,
    );
    expect(recording.steps.slice(0, 2).map((step: { selector: string }) => step.selector)).toEqual([
      '#query',
      '#query',
    ]);
    await core.execute('browser.teach', { id: tab.id, recording: false });
    const manifests = core
      .snapshot()
      .messages.filter((message) =>
        message.attachments?.some((file) => file.name === 'browser-recording-summary.json'),
      );
    expect(manifests).toHaveLength(1);
    expect(manifests[0].conversationId).toBe(thread.id);
    expect(manifests[0].attachments![0].content).not.toContain('first input');
    const decoded = Buffer.from(
      manifests[0].attachments![0].content.split(',')[1],
      'base64',
    ).toString();
    expect(decoded).not.toContain('first input');
    const lesson = await core.execute('browser.lesson', {
      agentId: agent.id,
      tabId: tab.id,
      name: 'Search lesson',
      steps: recording.steps,
      parameters: { query: 1 },
    });
    expect(
      core.store
        .all<{ browserLessonId?: string }>('routines')
        .some((row) => row.browserLessonId === lesson.id),
    ).toBe(false);
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: 'Learn this as a skill',
      clientMessageId: 'learn-recording',
    });
    core.delivery({ ...delivery, status: 'running' });
    const saved: any = await executeAgentTool(
      core,
      agent,
      delivery,
      'browser_learn_skill',
      {
        tabId: tab.id,
        lessonId: lesson.id,
        name: 'recorded-search',
        description: 'Search using a reviewed input',
      },
      'learn',
    );
    expect(saved).toMatchObject({ saved: true, steps: 3, parameters: ['query'] });
    const skill = core.snapshot().skills.find((skill) => skill.id === saved.id)!;
    expect(parseProcedure(skill.content)?.parameters).toEqual({ query: 1 });
    expect(
      readFileSync(
        join(core.store.dir, 'local-skills', skill.id, String(skill.revision), 'SKILL.md'),
        'utf8',
      ),
    ).toContain('agentdesk-browser-procedure');
    const replay: any = await executeAgentTool(
      core,
      agent,
      delivery,
      'browser_replay_skill',
      { tabId: tab.id, skillId: skill.id, values: { query: 'different input' } },
      'replay',
    );
    expect(replay).toMatchObject({ steps: 3, url: 'https://teaching.example.test/search' });
    expect(await page.locator('output').textContent()).toBe('different input');
    const running = core.execute('browser.replaySkill', {
      id: tab.id,
      skillId: skill.id,
      values: { query: 'different input' },
    });
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId: skill.id,
        values: { query: 'overlapping' },
      }),
    ).rejects.toThrow('already running');
    await running;
    await expect(
      core.execute('browser.replaySkill', { id: tab.id, skillId: skill.id, values: {} }),
    ).rejects.toThrow('exactly');
    await core.execute('browser.takeover', { id: tab.id, takeover: true });
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId: skill.id,
        values: { query: 'blocked' },
      }),
    ).rejects.toThrow('control this page');
    expect(await page.locator('output').textContent()).toBe('different input');
    expect(
      (await core.execute('browser.teach', { id: tab.id, recording: true })).conversationId,
    ).toBe(agent.id);
    await core.execute('browser.teach', { id: tab.id, recording: true, conversationId: thread.id });
    core.store.put('threads', { ...thread, agentId: 'retired-agent' });
    expect((await core.execute('browser.teach', { id: tab.id, recording: false })).recording).toBe(
      false,
    );
  } finally {
    await browser.close();
    routines.close();
    core.store.close();
  }
}, 30000);

it('rejects mismatched parameters, ambiguous targets, disabled skill grants and human checks without fabricating replay success', async () => {
  const core = workspace(),
    secrets = new Secrets(core.store),
    routines = new Routines(core),
    browser = new BrowserService(core, secrets);
  registerKnowledge(core, secrets);
  try {
    const agent = await core.execute('agent.create', { name: 'Bounded teacher' }),
      tab = await core.execute('browser.open', { agentId: agent.id });
    const page = await browser.page(tab.id);
    let body = html;
    await page.route('https://teaching.example.test/**', (route) =>
      route.fulfill({ contentType: 'text/html', body }),
    );
    await core.execute('browser.navigate', {
      id: tab.id,
      url: 'https://teaching.example.test/search',
    });
    const steps = [
      { kind: 'type', selector: '#query', text: 'original' },
      { kind: 'press', key: 'Enter' },
    ];
    await expect(
      core.execute('browser.lesson', {
        agentId: agent.id,
        tabId: tab.id,
        name: 'Invalid',
        steps,
        parameters: { bad: 1 },
      }),
    ).rejects.toThrow('typing steps');
    const lesson = await core.execute('browser.lesson', {
      agentId: agent.id,
      tabId: tab.id,
      name: 'Review',
      steps,
      parameters: { query: 0 },
    });
    const saved = await core.execute('browser.learnSkill', {
      id: tab.id,
      lessonId: lesson.id,
      name: 'bounded-search',
      description: 'Reviewed test procedure',
    });
    body =
      '<!doctype html><title>Human check fixture</title><p>Verify you are human</p><input id="query">';
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId: saved.id,
        values: { query: 'not typed' },
      }),
    ).rejects.toThrow('Human check');
    expect(await page.locator('#query').inputValue()).toBe('');
    await expect(
      core.execute('browser.replay', {
        id: lesson.id,
        tabId: tab.id,
        values: { query: 'not automated' },
      }),
    ).rejects.toThrow('Human check');
    body = html.replace('<input id="query">', '<input id="query"><input id="query">');
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId: saved.id,
        values: { query: 'ambiguous' },
      }),
    ).rejects.toThrow('target changed');
    const skill = core.snapshot().skills.find((row) => row.id === saved.id)!;
    core.store.put('skills', { ...skill, enabled: false });
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId: saved.id,
        values: { query: 'disabled' },
      }),
    ).rejects.toThrow('enabled skill');
  } finally {
    await browser.close();
    routines.close();
    core.store.close();
  }
}, 30000);

it('keeps reviewed lessons, input names, skill grants and summaries across restart and validated backup without restarting private recordings', async () => {
  const { workspaceBackup, restoreWorkspace } = await import('../server/backup');
  let core = workspace();
  const dir = core.store.dir;
  let routines = new Routines(core),
    secrets = new Secrets(core.store),
    browser = new BrowserService(core, secrets);
  registerKnowledge(core, secrets);
  const restored = workspace();
  let restoredBrowser: BrowserService | undefined, restoredRoutines: Routines | undefined;
  try {
    const agent = await core.execute('agent.create', { name: 'Persistent teacher' });
    const tab = await core.execute('browser.open', { agentId: agent.id });
    const lesson = await core.execute('browser.lesson', {
      agentId: agent.id,
      tabId: tab.id,
      name: 'Durable idea',
      steps: [
        { kind: 'type', selector: '#idea', text: 'replace this sample' },
        { kind: 'press', key: 'Enter' },
      ],
      parameters: { idea: 0 },
    });
    const skill = await core.execute('browser.learnSkill', {
      id: tab.id,
      lessonId: lesson.id,
      name: 'durable-idea',
      description: 'Reviewed local idea',
    });
    expect(core.snapshot().skills.find((row) => row.id === skill.id)?.content).not.toContain(
      'replace this sample',
    );
    await browser.close();
    routines.close();
    core.store.close();
    core = new Core(new Store(dir));
    secrets = new Secrets(core.store);
    routines = new Routines(core);
    browser = new BrowserService(core, secrets);
    registerKnowledge(core, secrets);
    const saved = await core.execute('browser.lessons', { agentId: agent.id });
    expect(saved[0]).toMatchObject({ id: lesson.id, parameters: { idea: 0 } });
    await core.execute('browser.replaySkill', {
      id: tab.id,
      skillId: skill.id,
      values: { idea: 'after restart' },
    });
    expect(await (await browser.page(tab.id)).locator('#result').textContent()).toContain(
      'A little more after restart.',
    );
    restoreWorkspace(restored, workspaceBackup(core));
    expect(restored.store.all('browserRecordings')).toEqual([]);
    restoredRoutines = new Routines(restored);
    const restoredSecrets = new Secrets(restored.store);
    restoredBrowser = new BrowserService(restored, restoredSecrets);
    registerKnowledge(restored, restoredSecrets);
    expect((await restored.execute('browser.lessons', { agentId: agent.id }))[0]).toMatchObject({
      id: lesson.id,
      parameters: { idea: 0 },
    });
    const next = await restored.execute('browser.open', { agentId: agent.id });
    await restored.execute('browser.replaySkill', {
      id: next.id,
      skillId: skill.id,
      values: { idea: 'after restore' },
    });
    expect(await (await restoredBrowser.page(next.id)).locator('#result').textContent()).toContain(
      'A little more after restore.',
    );
    const other = await restored.execute('agent.create', { name: 'Other teacher' }),
      foreign = await restored.execute('browser.open', { agentId: other.id });
    await expect(
      restored.execute('browser.replaySkill', {
        id: foreign.id,
        skillId: skill.id,
        values: { idea: 'denied' },
      }),
    ).rejects.toThrow('granted');
    await expect(
      restored.execute('browser.learnSkill', {
        id: foreign.id,
        lessonId: lesson.id,
        name: 'wrong-agent',
        description: 'Should fail',
      }),
    ).rejects.toThrow('mismatch');
  } finally {
    await browser.close();
    routines.close();
    core.store.close();
    await restoredBrowser?.close();
    restoredRoutines?.close();
    restored.store.close();
  }
}, 30000);

it('requires effective manage grants to review or learn and prevents read-only, mismatched and restricted administrator bypasses', async () => {
  const { Auth } = await import('../server/auth');
  const { actors } = await import('../server/request-context');
  const core = workspace(),
    secrets = new Secrets(core.store),
    routines = new Routines(core),
    browser = new BrowserService(core, secrets);
  registerKnowledge(core, secrets);
  try {
    const agent = await core.execute('agent.create', { name: 'Scoped teacher' }),
      tab = await core.execute('browser.open', { agentId: agent.id });
    const lesson = await core.execute('browser.lesson', {
      agentId: agent.id,
      tabId: tab.id,
      name: 'Scoped idea',
      steps: [{ kind: 'type', selector: '#idea', text: 'ordinary' }],
    });
    const auth = new Auth(core, 'local-fixture');
    const restricted = {
      id: 'restricted',
      email: 'fixture@example.test',
      role: 'admin' as const,
      agentIds: [agent.id],
      agentAccess: { [agent.id]: 'chat' as const },
    };
    const input = {
      id: tab.id,
      lessonId: lesson.id,
      name: 'scope-idea',
      description: 'Reviewed idea',
    };
    expect(() => auth.authorize(restricted, 'browser.learnSkill', input)).toThrow('permission');
    expect(() =>
      auth.authorize(restricted, 'browser.lesson', {
        agentId: agent.id,
        tabId: tab.id,
        name: 'Denied',
        steps: [{ kind: 'press', key: 'Enter' }],
      }),
    ).toThrow('permission');
    await expect(
      actors.run(restricted, () => core.execute('browser.learnSkill', input)),
    ).rejects.toThrow('Manage permission');
    const readonly = {
      ...restricted,
      role: 'read-only' as const,
      agentAccess: { [agent.id]: 'manage' as const },
    };
    expect(() =>
      auth.authorize(readonly, 'browser.replaySkill', {
        id: tab.id,
        skillId: 'any-skill',
        values: {},
      }),
    ).toThrow();
    const enabled = await core.execute('browser.learnSkill', input);
    await expect(
      actors.run(readonly, () =>
        core.execute('browser.replaySkill', { id: tab.id, skillId: enabled.id, values: {} }),
      ),
    ).rejects.toThrow('permission');
  } finally {
    await browser.close();
    routines.close();
    core.store.close();
  }
}, 30000);

it('rechecks grants after navigation and never records or replays protected input values', async () => {
  const core = workspace(),
    secrets = new Secrets(core.store),
    routines = new Routines(core),
    browser = new BrowserService(core, secrets);
  registerKnowledge(core, secrets);
  try {
    const agent = await core.execute('agent.create', { name: 'Protected teacher' }),
      tab = await core.execute('browser.open', { agentId: agent.id });
    const page = await browser.page(tab.id);
    let revoke = false,
      protectedField = true,
      stopDelivery = '',
      skillId = '';
    await page.route('https://protected.example.test/**', async (route) => {
      if (revoke) {
        const skill = core.snapshot().skills.find((row) => row.id === skillId)!;
        core.store.put('skills', { ...skill, enabled: false });
      }
      if (stopDelivery) core.delivery({ ...core.getDelivery(stopDelivery), status: 'stopped' });
      await route.fulfill({
        contentType: 'text/html',
        body:
          '<!doctype html><title>Protected fixture</title><input id="query" type="' +
          (protectedField ? 'password' : 'text') +
          '">',
      });
    });
    await core.execute('browser.navigate', {
      id: tab.id,
      url: 'https://protected.example.test/start',
    });
    const lesson = await core.execute('browser.lesson', {
      agentId: agent.id,
      tabId: tab.id,
      name: 'Protected',
      steps: [{ kind: 'type', selector: '#query', text: '' }],
      parameters: { input: 0 },
    });
    const saved = await core.execute('browser.learnSkill', {
      id: tab.id,
      lessonId: lesson.id,
      name: 'protected-review',
      description: 'Review will refuse protected fields',
    });
    skillId = saved.id;
    revoke = true;
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId,
        values: { input: 'fixture-only-value' },
      }),
    ).rejects.toThrow('revoked');
    expect(await page.locator('#query').inputValue()).toBe('');
    revoke = false;
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: 'Replay until stopped',
      clientMessageId: 'stopped-replay',
    });
    core.delivery({ ...delivery, status: 'running' });
    stopDelivery = delivery.id;
    protectedField = false;
    const disabled = core.snapshot().skills.find((row) => row.id === skillId)!;
    core.store.put('skills', { ...disabled, enabled: true });
    await expect(
      executeAgentTool(
        core,
        agent,
        delivery,
        'browser_replay_skill',
        { tabId: tab.id, skillId, values: { input: 'interrupted-value' } },
        'stopped-replay',
      ),
    ).rejects.toThrow('no longer active');
    expect(await page.locator('#query').inputValue()).toBe('');
    stopDelivery = '';
    protectedField = true;
    const skill = core.snapshot().skills.find((row) => row.id === skillId)!;
    core.store.put('skills', { ...skill, enabled: true });
    await expect(
      core.execute('browser.replaySkill', {
        id: tab.id,
        skillId,
        values: { input: 'fixture-only-value' },
      }),
    ).rejects.toThrow('Protected field');
    await core.execute('browser.teach', { id: tab.id, recording: true });
    const refs = await core.execute('browser.snapshot', { id: tab.id });
    await expect(
      core.execute('browser.action', {
        id: tab.id,
        kind: 'type',
        ref: refs.find((row: { tag: string }) => row.tag === 'input').ref,
        text: 'fixture-only-value',
      }),
    ).rejects.toThrow('Sensitive fields');
    const stopped = await core.execute('browser.teach', { id: tab.id, recording: false });
    expect(stopped.steps).toEqual([]);
    expect(JSON.stringify(core.store.all('browserRecordings'))).not.toContain('fixture-only-value');
    await core.execute('browser.teach', { id: tab.id, recording: true });
    await core.execute('browser.navigate', {
      id: tab.id,
      url: 'https://protected.example.test/finish',
    });
    expect((await core.execute('browser.teach', { id: tab.id, recording: false })).url).toBe(
      'https://protected.example.test/start',
    );
  } finally {
    await browser.close();
    routines.close();
    core.store.close();
  }
}, 30000);
