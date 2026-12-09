import { it, expect } from 'vitest';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { resolve } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { recordAudit } from '../server/audit';
import { buildDiagnostics, turnSteps } from '../server/diagnostics';

const FAKE_KEY = 'sk-live-FAKEKEY-do-not-export-0123456789';
const PROMPT = 'PROMPT-TEXT-marker-7f3a';
const FILE = 'FILE-CONTENT-marker-9c21';
const DAY = 86400000;

function workspace() {
  mkdirSync(resolve('.agentdesk'), { recursive: true });
  return new Core(new Store(mkdtempSync(resolve('.agentdesk/diag-'))));
}

it('the diagnostics zip has the required parts, per-agent totals for 7 days, and no prompt, file content or key', async () => {
  const core = workspace();
  try {
    const now = Date.now();
    const agent = await core.execute('agent.create', { name: 'Reporter' });
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: PROMPT + ' ' + FAKE_KEY,
      clientMessageId: 'diag-recent',
    });
    core.delivery({
      ...delivery,
      status: 'complete',
      createdAt: now - DAY,
      usage: { promptTokens: 1200, completionTokens: 300, cost: 0.02 },
    } as any);
    core.delivery({
      ...delivery,
      id: delivery.id + '-old',
      clientMessageId: 'diag-old',
      status: 'complete',
      createdAt: now - 8 * DAY,
      usage: { promptTokens: 9999, completionTokens: 9999, cost: 9.99 },
    } as any);
    for (let i = 0; i < 25; i++)
      recordAudit(core.store.db, {
        actor: 'owner',
        surface: 'test',
        action: 'tool.permission',
        target: 'schedule_task',
        decision: 'allowed',
        outcome: 'ran',
        args: { action: 'create schedule', apiKey: FAKE_KEY, note: FAKE_KEY, row: i },
      });

    const zip = buildDiagnostics(core, now);
    const files = unzipSync(zip);
    expect(Object.keys(files).sort()).toEqual(
      ['agents.json', 'audit.json', 'runner.json', 'version.json'].sort(),
    );
    const version = JSON.parse(strFromU8(files['version.json']));
    expect(version).toMatchObject({ appVersion: expect.any(String), platform: expect.stringContaining(process.platform) });
    expect(version.schemaVersion).toEqual(expect.any(Number));

    const agents = JSON.parse(strFromU8(files['agents.json']));
    const row = agents.find((a: any) => a.id === agent.id);
    expect(row).toMatchObject({ tokens7d: 1500, cost7d: 0.02 });

    const audit = JSON.parse(strFromU8(files['audit.json']));
    expect(audit.length).toBe(20);

    expect(JSON.parse(strFromU8(files['runner.json']))).toEqual(expect.any(Array));

    // The raw zip bytes must not contain the key, the prompt text, or file content.
    const raw = Buffer.from(zip);
    for (const secret of [FAKE_KEY, PROMPT, FILE]) expect(raw.includes(Buffer.from(secret))).toBe(false);
  } finally {
    core.store.close();
  }
});

it('the one-turn view lists steps with shapes and outcomes, and redacts the same way', async () => {
  const core = workspace();
  try {
    const agent = await core.execute('agent.create', { name: 'Stepper' });
    const delivery = await core.execute('message.send', {
      agentId: agent.id,
      text: PROMPT,
      clientMessageId: 'diag-steps',
    });
    core.delivery({
      ...delivery,
      status: 'complete',
      workSteps: [
        {
          id: delivery.id + '-step-1',
          sequence: 1,
          tool: 'browser_act',
          inputShape: 'object',
          outcome: 'done',
          startedAt: 1,
          durationMs: 5,
        },
      ],
    } as any);
    const view = turnSteps(core, delivery.id);
    expect(view.steps).toHaveLength(1);
    expect(view.steps[0]).toMatchObject({ tool: 'browser_act', outcome: 'done' });
    expect(JSON.stringify(view)).not.toContain(PROMPT);
    expect(JSON.stringify(view)).not.toContain(FILE);
  } finally {
    core.store.close();
  }
});
