import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { deterministicRoute, mentionedMembers } from '../shared/channel-routing';
import { beginWorkStep } from '../server/work-steps';
import { AccountRenewal } from '../server/account-renewal';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerRunner } from '../server/runner';
import { Depth } from '../server/depth';
import { registerMcp } from '../server/mcp-client';
import { registerMcpOAuth } from '../server/mcp-oauth';

it('routes Unicode and regex-metacharacter names literally without selecting longer names', () => {
  const members = [
    { id: 'a', name: 'दीपू' },
    { id: 'b', name: 'A+B (review)' },
    { id: 'c', name: '李明' },
  ];
  for (const member of members) {
    expect(mentionedMembers('@' + member.name + ', inspect', members)).toEqual([member.id]);
    expect(mentionedMembers('@' + member.name + 'Extra', members)).toEqual([]);
    expect(
      deterministicRoute({
        text: 'Please ask ' + member.name + '!',
        members,
        tasks: [],
        leadId: 'a',
      }),
    ).toEqual([member.id]);
  }
});

it('bounds persisted work traces to 200 steps and preserves ordering under reverse completion', () => {
  let delivery: any = { id: 'bounded-turn' };
  const store = {
    getDelivery: () => structuredClone(delivery),
    delivery: (value: any) => {
      delivery = value;
    },
  };
  const finish = Array.from({ length: 205 }, (_, i) =>
    beginWorkStep(store, delivery.id, 'tool-' + i, {
      token: 'never-persist',
      payload: { value: 'private text' },
    }),
  );
  finish.reverse().forEach((done) => done('error'));
  expect(delivery.workSteps).toHaveLength(200);
  expect(delivery.workSteps.map((s: any) => s.sequence)).toEqual(
    Array.from({ length: 200 }, (_, i) => i + 1),
  );
  expect(delivery.workSteps.every((s: any) => s.outcome === 'error' && s.durationMs >= 0)).toBe(
    true,
  );
  expect(JSON.stringify(delivery)).not.toContain('never-persist');
  expect(JSON.stringify(delivery)).not.toContain('private text');
});

it('sign-out racing a refresh removes rotated tokens and refuses later use', async () => {
  let resolveResponse!: (value: Response) => void;
  const tokens = new Map([
    ['mcp-account-one', 'old'],
    ['mcp-refresh-one', 'refresh'],
  ]);
  let account = {
    id: 'one',
    serverId: 'server',
    expiresAt: 1,
    tokenUrl: 'http://fixture/token',
    clientId: 'fixture',
  };
  const renewal = new AccountRenewal({
    get: () => account,
    save: (next: any) => {
      account = next;
    },
    vault: {
      get: (k) => tokens.get(k),
      set: (k, v) => tokens.set(k, v),
      remove: (k) => tokens.delete(k),
    },
    transport: () =>
      new Promise<Response>((r) => {
        resolveResponse = r;
      }),
  });
  const refreshing = renewal.beforeUse('one');
  const signingOut = renewal.revoke('one');
  resolveResponse(
    new Response(
      JSON.stringify({
        access_token: 'rotated',
        refresh_token: 'rotated-refresh',
        expires_in: 3600,
      }),
    ),
  );
  expect(await refreshing).toBe('sign-in needed');
  await signingOut;
  expect(tokens.size).toBe(0);
  expect(await renewal.beforeUse('one')).toBe('sign-in needed');
});

it('renews through a loopback HTTP issuer before an actual MCP child, isolates account targets, and revokes locally', async () => {
  const requests: { path: string; body: URLSearchParams }[] = [];
  const issuer = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      requests.push({ path: req.url!, body: new URLSearchParams(body) });
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify(
          req.url === '/revoke'
            ? {}
            : {
                access_token: 'rotated-loopback-token',
                refresh_token: 'rotated-loopback-refresh',
                expires_in: 3600,
              },
        ),
      );
    });
  });
  await new Promise<void>((r) => issuer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + (issuer.address() as any).port;
  const dir = mkdtempSync(join(tmpdir(), 'depth-renewal-integration-'));
  const core = new Core(new Store(dir)),
    secrets = new Secrets(core.store);
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  registerMcp(core, secrets);
  registerMcpOAuth(core, secrets);
  try {
    const server = await core.execute('mcp.save', {
      name: 'Local fixture',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-server.mjs')],
      enabled: true,
    });
    const agent = await core.execute('agent.create', { name: 'Local member' });
    for (const id of ['one', 'two']) {
      core.store.put('mcpAccounts', {
        id,
        serverId: server.id,
        expiresAt: 1,
        tokenUrl: base + '/token',
        revokeUrl: base + '/revoke',
        clientId: 'fixture',
      });
      secrets.set('mcp-account-' + id, 'old-' + id);
      secrets.set('mcp-refresh-' + id, 'refresh-' + id);
    }
    await core.execute('mcp.grant', { serverId: server.id, agentId: agent.id, tools: ['echo'] });
    await core.execute('mcp.target', { serverId: server.id, agentId: agent.id, accountId: 'one' });
    await expect(
      core.execute('mcp.request', {
        id: server.id,
        agentId: agent.id,
        accountId: 'two',
        tool: 'echo',
        args: {},
      }),
    ).rejects.toThrow('target mismatch');
    expect(requests).toHaveLength(0);
    const result = await core.execute('mcp.request', {
      id: server.id,
      agentId: agent.id,
      tool: 'echo',
      args: { local: true },
    });
    const fingerprint = createHash('sha256').update('rotated-loopback-token').digest('hex');
    expect(JSON.parse(result.content[0].text).accountFingerprint).toBe(fingerprint);
    expect(requests[0].body.get('grant_type')).toBe('refresh_token');
    expect(requests[0].body.get('refresh_token')).toBe('refresh-one');
    expect(secrets.get('mcp-account-two')).toBe('old-two');
    expect(core.store.all<any>('mcpApprovals').at(-1).status).toBe('done');
    await core.execute('mcp.accountdelete', { id: 'one' });
    expect(requests.at(-1)!.path).toBe('/revoke');
    expect(requests.at(-1)!.body.get('token')).toBe('rotated-loopback-refresh');
    expect(secrets.get('mcp-account-one')).toBeUndefined();
    expect(core.store.all('mcpTargets')).toEqual([]);
    expect(secrets.get('mcp-account-two')).toBe('old-two');
  } finally {
    vi.unstubAllEnvs();
    issuer.closeAllConnections();
    await new Promise<void>((r) => issuer.close(() => r()));
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('tool-less side calls accept compliant fixtures and reject a child that reports tools anyway', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'depth-tool-policy-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core);
  const depth = new Depth(core, runtime);
  registerRunner(core, new Secrets(core.store), runtime);
  try {
    for (const [extra, allowed] of [
      [[], true],
      [['--ignore-tool-policy'], false],
    ] as const) {
      const provider = await core.execute('runner.save', {
        name: 'Policy fixture',
        command: process.execPath,
        args: [resolve('tests/fixtures/command-agent.mjs'), ...extra],
        models: ['fixture-model'],
      });
      const agent = await core.execute('agent.create', {
        name: 'Policy member',
        provider: provider.id,
        model: 'fixture-model',
      });
      const call = depth.ask(agent.id, 'Tool-less local question');
      if (allowed) expect(await call).toContain('Started:');
      else {
        // The JSON-lines boundary intentionally normalizes callback refusals.
        await expect(call).rejects.toThrow('Invalid runner event');
        expect(
          core.store
            .all<any>('runnerEvents')
            .filter((row) => row.agentId === agent.id && row.event.type === 'tool'),
        ).toEqual([]);
      }
    }
  } finally {
    depth.close();
    runtime.close();
    await Promise.all([depth.settle(), runtime.settle()]);
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
