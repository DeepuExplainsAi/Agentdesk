import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import type { Core } from './core';
import { redactArguments, scrubUrls } from './audit';
import { providerHealth } from './runner';

const DAY = 86400000;
const appVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  .version as string;

/** One zip for support: version, platform, schema, 7-day totals per agent, 20 redacted audit rows, runner health.
 * It never holds prompt text, message text, file contents, or keys. Stored (level 0) so the bytes are greppable. */
export function buildDiagnostics(core: Core, now = Date.now()): Uint8Array {
  const schemaVersion = (
    core.store.db.prepare('SELECT COALESCE(MAX(version),0) AS v FROM migrations').get() as {
      v: number;
    }
  ).v;
  const since = now - 7 * DAY;
  const deliveries = (
    core.store.db.prepare('SELECT data FROM deliveries').all() as { data: string }[]
  ).map((row) => JSON.parse(row.data));
  const agents = core.store.all<any>('agents').map((a) => {
    const rows = deliveries.filter((d) => d.agentId === a.id && (d.createdAt ?? 0) >= since);
    const tokens = rows.reduce(
      (sum, d) => sum + (d.usage?.promptTokens ?? 0) + (d.usage?.completionTokens ?? 0),
      0,
    );
    const cost = rows.reduce((sum, d) => sum + (d.usage?.cost ?? 0), 0);
    return {
      id: a.id,
      name: a.name,
      provider: a.provider,
      model: a.model,
      turns7d: rows.length,
      tokens7d: tokens,
      cost7d: Math.round(cost * 1e6) / 1e6,
    };
  });
  const audit = (
    core.store.db
      .prepare(
        'SELECT id,created_at,actor,action,target,outcome,surface,agent,decision,args FROM audit_log ORDER BY created_at DESC, rowid DESC LIMIT 20',
      )
      .all() as any[]
  ).map((row) => ({
    ...row,
    target: scrubUrls(row.target ?? ''),
    outcome: scrubUrls(row.outcome ?? ''),
    args: row.args ? JSON.stringify(redactArguments(JSON.parse(row.args))).slice(0, 300) : null,
  }));
  return zipSync(
    {
      'version.json': strToU8(
        JSON.stringify(
          {
            appVersion,
            platform: process.platform,
            arch: process.arch,
            node: process.version,
            schemaVersion,
            exportedAt: new Date(now).toISOString(),
          },
          null,
          2,
        ),
      ),
      'agents.json': strToU8(JSON.stringify(agents, null, 2)),
      'audit.json': strToU8(JSON.stringify(audit, null, 2)),
      'runner.json': strToU8(JSON.stringify(providerHealth(), null, 2)),
    },
    { level: 0 },
  );
}

/** One turn's steps: tool, input shape (types and keys, never values), and outcome. */
export function turnSteps(core: Core, deliveryId: string) {
  const delivery = core.getDelivery(deliveryId);
  const agent = core.store.get<any>('agents', delivery.agentId);
  return {
    deliveryId,
    agent: agent?.name ?? '',
    status: delivery.status,
    usage: delivery.usage
      ? {
          promptTokens: delivery.usage.promptTokens ?? 0,
          completionTokens: delivery.usage.completionTokens ?? 0,
          cost: delivery.usage.cost ?? 0,
        }
      : undefined,
    steps: (delivery.workSteps ?? []).map((s) => ({
      sequence: s.sequence,
      tool: s.tool,
      inputShape: s.inputShape,
      outcome: s.outcome,
      durationMs: s.durationMs,
    })),
  };
}

/** Registers the export and the one-turn view as commands. */
export function registerDiagnostics(core: Core) {
  core.handlers.set('diagnostics.export', () => {
    const date = new Date().toISOString().slice(0, 10);
    return {
      filename: `agentdesk-diagnostics-${date}.zip`,
      base64: Buffer.from(buildDiagnostics(core)).toString('base64'),
    };
  });
  core.handlers.set('turn.steps', ({ deliveryId }: { deliveryId: string }) =>
    turnSteps(core, deliveryId),
  );
}
