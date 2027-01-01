// AUD-01-106-A: IDLE watcher rule engine. Pure.
export const MAIL_RULE_BATCH = 100;

export type MailRule = { id: string; kind: 'sender' | 'domain'; value: string; target: string };

/** Exact sender rules first; otherwise the longest domain rule that is the domain or a dotted suffix of it. */
export function matchMailRule(sender: string, rules: MailRule[]): MailRule | null {
  const address = sender.trim().toLowerCase();
  const exact = rules.find((r) => r.kind === 'sender' && r.value.toLowerCase() === address);
  if (exact) return exact;
  const domain = address.slice(address.lastIndexOf('@') + 1);
  let best: MailRule | null = null;
  for (const rule of rules) {
    if (rule.kind !== 'domain') continue;
    const value = rule.value.toLowerCase();
    if (domain !== value && !domain.endsWith('.' + value)) continue;
    if (!best || value.length > best.value.length) best = rule;
  }
  return best;
}

export function batchUids<T>(uids: T[], size = MAIL_RULE_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < uids.length; i += size) out.push(uids.slice(i, i + size));
  return out;
}
