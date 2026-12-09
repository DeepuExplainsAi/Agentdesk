import type { DatabaseSync } from 'node:sqlite';
import { uid } from './core';

/** Keys whose values are never written to the audit log. */
const SECRET_KEY =
  /secret|token|password|passwd|authorization|cookie|api[-_]?key|credential|private/i;
/** Values that look like a credential, whatever key holds them. */
const SECRET_VALUE = /^(sk-|ghp_|github_pat_|xox[abprs]-|AKIA)|^Bearer\s/i;
const MAX_ARGS = 4000;

export type AuditDecision = 'allowed' | 'asked' | 'denied' | 'none';
export type AuditEntry = {
  actor: string;
  surface: string;
  agent?: string;
  action: string;
  target?: string;
  decision: AuditDecision;
  outcome: string;
  args?: unknown;
};

/** Returns a copy with secret keys and secret-looking strings replaced. Other values are kept. */
export function redactArguments(value: unknown, key = ''): unknown {
  if (SECRET_KEY.test(key)) return '[redacted]';
  if (typeof value === 'string') return SECRET_VALUE.test(value) ? '[redacted]' : value;
  if (Array.isArray(value)) return value.map((item) => redactArguments(item));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([name, item]) => [name, redactArguments(item, name)]),
    );
  return value;
}

/** Appends one record. The table refuses updates and deletes; this is the only writer. */
export function recordAudit(db: DatabaseSync, entry: AuditEntry) {
  const args = JSON.stringify(redactArguments(entry.args ?? {})).slice(0, MAX_ARGS);
  db.prepare(
    'INSERT INTO audit_log(id,created_at,actor,action,target,outcome,surface,agent,decision,args) VALUES(?,?,?,?,?,?,?,?,?,?)',
  ).run(
    uid('audit'),
    Date.now(),
    entry.actor || 'anonymous',
    entry.action,
    entry.target ?? '',
    entry.outcome.slice(0, 2000),
    entry.surface,
    entry.agent ?? '',
    entry.decision,
    args,
  );
}
