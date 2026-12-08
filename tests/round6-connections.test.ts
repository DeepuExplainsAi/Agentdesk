import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { Depth } from '../server/depth';
import { MailService } from '../server/mail';
import { mailFixture } from './fixtures/mail-server';
import { registerMcpOAuth } from '../server/mcp-oauth';
import { registerMcp } from '../server/mcp-client';
import { Workflows } from '../server/workflows';
let core: Core, runtime: Runtime, secrets: Secrets, depth: Depth, mail: MailService, dir: string;
const wait = () => new Promise((r) => setTimeout(r, 10));
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-connections-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime, {});
  depth = new Depth(core, runtime);
  mail = new MailService(core, secrets, depth);
  registerMcp(core, secrets);
  registerMcpOAuth(core, secrets);
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '0');
});
afterEach(async () => {
  depth.close();
  runtime.close();
  await Promise.all([runtime.settle(), depth.settle()]);
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
it('syncs actual IMAP folder/message literals, encrypts connection credentials, autosaves drafts/templates and sends via SMTP fixture', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_MAIL', '1');
  const fixture = await mailFixture();
  try {
    await core.execute('mail.configure', {
      host: '127.0.0.1',
      imapPort: fixture.imapPort,
      smtpPort: fixture.smtpPort,
      user: 'owner@example.test',
      password: 'fixture-mail-password',
      tls: false,
    });
    expect(JSON.stringify(core.store.all('secrets'))).not.toContain('fixture-mail-password');
    expect(JSON.stringify(await core.execute('depth.list'))).not.toContain('fixture-mail-password');
    const result = await core.execute('mail.sync');
    expect(result.folders).toEqual(['INBOX', 'Archive']);
    expect(result.messages).toBe(2);
    expect(core.store.all<any>('mailMessages')[0].raw).toContain('<script>');
    const draft = await core.execute('mail.draft', {
      to: 'recipient@example.test',
      subject: 'Fixture subject',
      text: 'First draft',
    });
    await core.execute('mail.draft', { ...draft, text: 'Edited draft' });
    await core.execute('mail.template', { name: 'Fixture template', text: 'Template body' });
    expect(core.store.all('mailTemplates')).toHaveLength(1);
    const a = await core.execute('agent.create', { name: 'Mail helper' });
    const suggestion = await core.execute('mail.suggest', {
      id: core.store.all<any>('mailMessages')[0].id,
      agentId: a.id,
    });
    expect(suggestion.text).toBeTruthy();
    expect(fixture.received).toHaveLength(0);
    await core.execute('mail.send', { id: draft.id });
    expect(fixture.received).toHaveLength(1);
    expect(fixture.received[0]).toContain(Buffer.from('Edited draft').toString('base64'));
    await expect(core.execute('mail.send', { id: draft.id })).rejects.toThrow('already sent');
    await expect(
      core.execute('mail.configure', {
        host: '127.0.0.1',
        imapPort: fixture.imapPort,
        smtpPort: fixture.smtpPort,
        user: 'owner@example.test',
        password: 'secret',
        tls: false,
      }),
    ).resolves.toBeTruthy();
  } finally {
    await fixture.close();
  }
});
it('refuses private or non-TLS mail without explicit host opt-in', async () => {
  await core.execute('mail.configure', {
    host: '127.0.0.1',
    imapPort: 993,
    smtpPort: 465,
    user: 'owner@example.test',
    password: 'fixture',
    tls: false,
  });
  await expect(core.execute('mail.sync')).rejects.toThrow('TLS');
});
it('rotates encrypted account keys on rate limits and fails over to backup models with a visible chat note', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const seen: string[] = [];
  const server = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      if (req.method === 'GET' && req.url === '/v1/models') {
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            data: (req.headers.authorization === 'Bearer restricted'
              ? ['primary']
              : ['primary', 'unavailable', 'backup']
            ).map((id) => ({ id })),
          }),
        );
        return;
      }
      const model = JSON.parse(data).model;
      seen.push(model + ':' + req.headers.authorization);
      if (
        model === 'primary' &&
        ['Bearer limited', 'Bearer restricted'].includes(String(req.headers.authorization))
      ) {
        res.writeHead(429);
        res.end();
      } else if (model === 'unavailable') {
        res.writeHead(503);
        res.end();
      } else {
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            choices: [{ message: { content: 'actual fixture answer' } }],
            usage: { prompt_tokens: 5, completion_tokens: 4 },
          }),
        );
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const p = await core.execute('provider.save', {
      name: 'Fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['primary', 'unavailable', 'backup'],
      enabled: true,
    });
    await core.execute('provider.accounts', { id: p.id, keys: ['limited', 'working'] });
    const a = await core.execute('agent.create', {
      name: 'Pool',
      provider: p.id,
      model: 'primary',
    });
    const d = await core.execute('message.send', {
      agentId: a.id,
      text: 'pool',
      clientMessageId: 'pool',
    });
    for (let i = 0; i < 200 && core.getDelivery(d.id).status !== 'complete'; i++) await wait();
    expect(core.getDelivery(d.id).status).toBe('complete');
    expect(seen).toContain('primary:Bearer limited');
    expect(seen).toContain('primary:Bearer working');
    expect(core.snapshot().messages.find((m) => m.deliveryId === d.id)?.text).toContain('Failover');
    await core.execute('agent.update', { id: a.id, model: 'unavailable' });
    await core.execute('provider.backups', {
      agentId: a.id,
      models: [{ provider: p.id, model: 'backup' }],
    });
    const b = await core.execute('message.send', {
      agentId: a.id,
      text: 'backup',
      clientMessageId: 'backup',
    });
    for (let i = 0; i < 200 && core.getDelivery(b.id).status !== 'complete'; i++) await wait();
    expect(core.getDelivery(b.id).status).toBe('complete');
    expect(seen.some((s) => s.startsWith('backup:'))).toBe(true);
    const q = await core.execute('provider.save', {
      name: 'Fallback',
      baseUrl: p.baseUrl,
      models: ['backup'],
      enabled: true,
    });
    const restricted = (
      await core.execute('provider.accountAdd', { id: p.id, apiKey: 'restricted' })
    ).accounts[0];
    await core.execute('agent.update', { id: a.id, provider: p.id, model: 'primary' });
    await core.execute('provider.accountAssign', {
      agentId: a.id,
      accountId: restricted.id,
      model: 'primary',
    });
    await core.execute('provider.backups', {
      agentId: a.id,
      models: [
        { provider: p.id, model: 'backup' },
        { provider: q.id, model: 'backup' },
      ],
    });
    const fallback = await core.execute('message.send', {
      agentId: a.id,
      text: 'restricted',
      clientMessageId: 'restricted-test',
    });
    for (let i = 0; i < 200 && core.getDelivery(fallback.id).status !== 'complete'; i++)
      await wait();
    expect(core.getDelivery(fallback.id)).toMatchObject({
      status: 'complete',
      provider: q.id,
      model: 'backup',
    });
    expect(seen).not.toContain('backup:Bearer restricted');
    expect(JSON.stringify(core.snapshot())).not.toContain('limited');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
it('exchanges PKCE authorization codes into multiple encrypted MCP accounts; state is single-use and grants always-allow are revocable', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  let verifier = '';
  const server = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      verifier = new URLSearchParams(data).get('code_verifier') || '';
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          access_token: 'fixture-only-token-' + new URLSearchParams(data).get('code'),
          expires_in: 3600,
        }),
      );
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const m = await core.execute('mcp.save', {
      name: 'Fixture',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-server.mjs')],
      enabled: true,
    });
    const base = `http://127.0.0.1:${(server.address() as any).port}`;
    for (let i = 0; i < 2; i++) {
      const flow = await core.execute('mcp.oauthstart', {
        serverId: m.id,
        name: 'Account ' + i,
        authorizeUrl: base + '/authorize',
        tokenUrl: base + '/token',
        clientId: 'fixture',
        redirectUri: 'http://localhost/callback',
      });
      const challenge = new URL(flow.authorizeUrl).searchParams.get('code_challenge');
      await core.execute('mcp.oauthfinish', { state: flow.state, code: 'fixture-code-' + i });
      expect(createHash('sha256').update(verifier).digest('base64url')).toBe(challenge);
      await expect(
        core.execute('mcp.oauthfinish', { state: flow.state, code: 'repeat' }),
      ).rejects.toThrow('used');
    }
    expect(core.store.all('mcpAccounts')).toHaveLength(2);
    expect(JSON.stringify(core.store.all('secrets'))).not.toContain('fixture-only-token');
    const a = await core.execute('agent.create', { name: 'Approved' });
    await expect(
      core.execute('mcp.request', { id: m.id, agentId: a.id, tool: 'echo', args: {} }),
    ).rejects.toThrow('grant');
    await core.execute('mcp.grant', { serverId: m.id, agentId: a.id, tools: [] });
    const request = await core.execute('mcp.request', {
      id: m.id,
      agentId: a.id,
      tool: 'echo',
      args: { value: 'one' },
    });
    await core.execute('mcp.decide', { id: request.id, approved: true, always: true });
    expect(core.store.all<any>('mcpGrants')[0].tools).toEqual(['echo']);
    await core.execute('mcp.request', {
      id: m.id,
      agentId: a.id,
      tool: 'echo',
      args: { value: 'two' },
    });
    expect(core.store.all<any>('mcpApprovals').at(-1).status).toBe('done');
    const accounts = core.store.all<any>('mcpAccounts');
    for (const [i, account] of accounts.entries()) {
      const result = await core.execute('mcp.request', {
        id: m.id,
        agentId: a.id,
        accountId: account.id,
        tool: 'echo',
        args: {},
      });
      // Child proves selection by a digest, never by echoing the credential into its result.
      expect(JSON.parse(result.content[0].text).accountFingerprint).toBe(
        createHash('sha256')
          .update('fixture-only-token-fixture-code-' + i)
          .digest('hex'),
      );
    }
    core.store.put('mcpAccounts', { ...accounts[0], expiresAt: 1 });
    await expect(
      core.execute('mcp.request', {
        id: m.id,
        agentId: a.id,
        accountId: accounts[0].id,
        tool: 'echo',
        args: {},
      }),
    ).rejects.toThrow('expired');
    await core.execute('mcp.accountdelete', { id: accounts[1].id });
    expect(secrets.get('mcp-account-' + accounts[1].id)).toBeUndefined();
    await core.execute('mcp.grant', { serverId: m.id, agentId: a.id, tools: [] });
    const pending = await core.execute('mcp.request', {
      id: m.id,
      agentId: a.id,
      tool: 'echo',
      args: {},
    });
    expect(pending.status).toBe('pending');
    await core.execute('mcp.revoke', { serverId: m.id, agentId: a.id });
    await expect(core.execute('mcp.decide', { id: pending.id, approved: true })).rejects.toThrow(
      'revoked',
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
it('workflow approvals survive an engine restart; folder, version restore and step input/output are persisted', async () => {
  let engine = new Workflows(core, runtime);
  try {
    const workflow = await core.execute('workflow.create', {
      name: 'Approval',
      graph: {
        nodes: [
          { id: 'p', kind: 'prompt', name: 'Prompt', x: 0, y: 0, text: 'input' },
          { id: 'a', kind: 'approval', name: 'Approve', x: 100, y: 0, text: '' },
          { id: 'o', kind: 'output', name: 'Output', x: 200, y: 0, text: '' },
        ],
        edges: [
          { id: 'pa', from: 'p', to: 'a', type: 'text' },
          { id: 'ao', from: 'a', to: 'o', type: 'text' },
        ],
      },
    });
    await core.execute('workflow.folder', { id: workflow.id, folder: 'Reviewed' });
    const run = await core.execute('workflow.run', { id: workflow.id, requestId: 'persist' });
    for (let i = 0; i < 100 && core.require<any>('runs', run.id).status !== 'approval'; i++)
      await wait();
    expect(core.require<any>('runs', run.id).status).toBe('approval');
    engine.close();
    engine = new Workflows(core, runtime);
    await core.execute('workflow.decide', { id: run.id, nodeId: 'a', approved: true });
    for (let i = 0; i < 100 && core.require<any>('runs', run.id).status !== 'done'; i++)
      await wait();
    const history = await core.execute('workflow.history', { id: workflow.id });
    expect(history[0].steps.at(-1).input).toBe('input');
    expect(history[0].steps.at(-1).output).toBe('input');
    expect(core.require<any>('workflows', workflow.id).folder).toBe('Reviewed');
    const versions = await core.execute('workflow.versions', { id: workflow.id });
    await core.execute('workflow.restore', {
      id: workflow.id,
      versionId: versions[0].id,
      revision: 0,
    });
    expect(core.require<any>('workflows', workflow.id).revision).toBe(1);
  } finally {
    engine.close();
  }
});
it('container definitions are non-root, healthchecked and keep credentials out of the image build context', () => {
  const docker = readFileSync('Dockerfile', 'utf8'),
    compose = readFileSync('docker-compose.yml', 'utf8');
  expect(docker).toContain('USER node');
  expect(docker).toContain('HEALTHCHECK');
  expect(docker).toContain('VOLUME /app/data');
  expect(compose).toContain('no-new-privileges:true');
  expect(compose).toContain('AGENTDESK_SAFE_MODE:-1');
  expect(readFileSync('.dockerignore', 'utf8')).toContain('.env');
});

it('gracefully stops in-flight trusted child exchanges instead of orphaning detached processes', async () => {
  const { mcpExchange } = await import('../server/mcp-client');
  const { stopProcesses, trackedProcessCount } = await import('../server/safe-mode');
  const result = mcpExchange(
    {
      id: 'hang',
      name: 'Hang fixture',
      executable: process.execPath,
      args: [resolve('tests/fixtures/mcp-server.mjs'), '--hang'],
      enabled: true,
    },
    'tools/list',
    {},
    dir,
  ).catch((e) => e.message);
  expect(trackedProcessCount()).toBe(1);
  stopProcesses();
  expect(await result).toContain('shutting down');
  expect(trackedProcessCount()).toBe(0);
});
