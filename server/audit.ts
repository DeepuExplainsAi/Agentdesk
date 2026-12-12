import type { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { currentActor } from './request-context';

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

const CREDENTIAL_PARAM = /token|key|secret|pass|pwd|sig|auth|code|session|credential|cookie/i;
/** Removes userinfo and credential-named query values from every URL inside a string. */
export function scrubUrls(text: string): string {
  // An apostrophe can sit inside a URL value, so the match runs through it. A quote that closes the
  // URL in running text is kept outside the match.
  // A match never runs into another URL's scheme, so a quoted URL placed right after this one is scrubbed as its own match.
  return text.replace(/https?:\/\/(?:(?!https?:\/\/)[^\s"<>])+/gi, (match) => {
    const trailing = match.endsWith("'") ? "'" : '';
    const raw = trailing ? match.slice(0, -1) : match;
    try {
      const url = new URL(raw);
      url.username = '';
      url.password = '';
      for (const key of [...url.searchParams.keys()])
        if (CREDENTIAL_PARAM.test(key)) url.searchParams.set(key, '[redacted]');
      return url.toString().replace(/%5Bredacted%5D/g, '[redacted]') + trailing;
    } catch {
      return match;
    }
  });
}

/** Returns a copy with secret keys and secret-looking strings replaced. Other values are kept. */
export function redactArguments(value: unknown, key = ''): unknown {
  if (SECRET_KEY.test(key)) return '[redacted]';
  if (typeof value === 'string') return SECRET_VALUE.test(value) ? '[redacted]' : scrubUrls(value);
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
    randomUUID(),
    Date.now(),
    entry.actor || 'anonymous',
    entry.action,
    scrubUrls(entry.target ?? ''),
    scrubUrls(entry.outcome).slice(0, 2000),
    entry.surface,
    entry.agent ?? '',
    entry.decision,
    args,
  );
}

// Outbound requests have no store of their own, so they write to every open store. A store registers
// when its Core is created and leaves when it closes. A second Core adds its own store and never
// replaces the first one's. With no open store, recording throws, so no request goes unrecorded.
const openStores = new Set<DatabaseSync>();
export function bindAuditStore(db: DatabaseSync) {
  openStores.add(db);
}
export function unbindAuditStore(db: DatabaseSync) {
  openStores.delete(db);
}

/** One record per outbound request: the host and method only. Headers and bodies are never recorded. */
export function recordOutbound(input: {
  host: string;
  method: string;
  decision: 'allowed' | 'denied';
}) {
  if (openStores.size === 0) throw new Error('Audit store is not bound');
  for (const db of openStores)
    recordAudit(db, {
      actor: currentActor()?.id || 'system',
      surface: 'network',
      action: 'network.request',
      target: input.host,
      decision: input.decision,
      outcome: input.decision === 'allowed' ? 'sent' : 'refused',
      args: { method: input.method },
    });
}
