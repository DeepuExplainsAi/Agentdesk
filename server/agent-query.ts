// Spec file 01 section 4.1 (AUD-01-045-B): runs a query against a tenant database under the query caps. Pure over the
// supervisor. The statement deadline (5,000 ms) and the database authorizer are not built (see AUD-01-003 and 005).
import type { AgentDbSupervisor } from './agent-db-supervisor';
import { capRows, checkSharedQuery } from './shared-db-limits';

export function runAgentQuery(
  supervisor: AgentDbSupervisor,
  path: string,
  sql: string,
  params: unknown[],
): { rows: Record<string, unknown>[]; truncated: boolean } {
  const check = checkSharedQuery(sql, params);
  if (!check.ok) throw new Error(check.reason);
  const db = supervisor.get(path);
  const rows = db.prepare(sql).all(...(params as never[])) as Record<string, unknown>[];
  return capRows(rows);
}
