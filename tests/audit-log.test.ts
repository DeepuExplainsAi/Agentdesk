import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { recordAudit, redactArguments } from '../server/audit';

// One append-only log: every risky action leaves one record with who, where, what, the decision,
// the outcome, and arguments with secrets redacted. Rows cannot be changed or removed.
function withStore(run: (core: Core) => void) {
  const dir = mkdtempSync(join(tmpdir(), 'audit-log-'));
  const core = new Core(new Store(dir));
  try {
    run(core);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

it('records the decision, surface, agent and redacted arguments of one action', () => {
  withStore((core) => {
    recordAudit(core.store.db, {
      actor: 'user-1',
      surface: 'browser',
      agent: 'agent-7',
      action: 'file.read',
      target: '/work/report.md',
      decision: 'denied',
      outcome: 'blocked by folder scope',
      args: { path: '/work/report.md', apiKey: 'sk-live-abc123', note: 'Bearer abc.def' },
    });
    const row = core.store.db.prepare('SELECT * FROM audit_log').get() as Record<string, string>;
    expect(row).toMatchObject({
      actor: 'user-1',
      surface: 'browser',
      agent: 'agent-7',
      action: 'file.read',
      target: '/work/report.md',
      decision: 'denied',
      outcome: 'blocked by folder scope',
    });
    expect(JSON.parse(row.args)).toEqual({
      path: '/work/report.md',
      apiKey: '[redacted]',
      note: '[redacted]',
    });
    expect(row.args).not.toContain('sk-live-abc123');
  });
});

it('redacts secret-looking keys and values at any depth and leaves other values alone', () => {
  expect(
    redactArguments({
      a: { password: 'x', list: [{ authorization: 'y' }, 'ghp_123'] },
      keyword: 'ok',
    }),
  ).toEqual({
    a: { password: '[redacted]', list: [{ authorization: '[redacted]' }, '[redacted]'] },
    keyword: 'ok',
  });
});

it('the log refuses updates and deletes: rows are append-only', () => {
  withStore((core) => {
    recordAudit(core.store.db, {
      actor: 'user-1',
      surface: 'runner',
      action: 'runner.leftover',
      target: 'delivery-1',
      decision: 'allowed',
      outcome: 'recorded',
    });
    expect(() => core.store.db.prepare("UPDATE audit_log SET outcome='changed'").run()).toThrow(
      /append-only/,
    );
    expect(() => core.store.db.prepare('DELETE FROM audit_log').run()).toThrow(/append-only/);
    expect(core.store.db.prepare('SELECT outcome FROM audit_log').get()).toEqual({
      outcome: 'recorded',
    });
  });
});
