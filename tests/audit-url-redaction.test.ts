import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { recordAudit } from '../server/audit';

// A credential inside a URL in a permission action must not reach the audit row, on Allow or Deny.
it('a credential in a URL query is not stored in the permission audit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-audit-url-'));
  const store = new Store(dir);
  try {
    const action = 'open https://portal.example.test/a?access_token=TOPSECRET123&page=2';
    for (const decision of ['allowed', 'denied'] as const)
      recordAudit(store.db, {
        actor: 'agent-1',
        surface: 'agent-tool',
        agent: 'agent-1',
        action: 'tool.permission',
        target: 'browser_open',
        decision,
        outcome: 'ran',
        args: { action, choice: 'Allow once' },
      });
    const rows = store.db.prepare('SELECT args FROM audit_log').all() as { args: string }[];
    expect(rows.length).toBe(2);
    for (const row of rows) {
      expect(row.args).not.toContain('TOPSECRET123');
      expect(row.args).toContain('page=2');
    }
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
