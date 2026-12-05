import { remoteAccessAllowed } from '../server/remote-access';
import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { actors } from '../server/request-context';
import { adapters, parseAdapterEvent, adapterArgs } from '../shared/adapters';
import { runJsonLines } from '../server/runner';
import { Operations, sealBackup, openBackup } from '../server/operations';
import { registerBackup } from '../server/backup';
import { ExtensionService } from '../server/extension';
import { PushService } from '../server/push';
import { Messaging } from '../server/messaging';
import {
  checkUpdate,
  verifyManifest,
  unsignedManifest,
  stageUpdate,
  rollbackUpdate,
} from '../desktop/updates';
let dir: string, core: Core, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-reach-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
const owner = {
  id: 'fixture-owner',
  email: 'owner@example.test',
  role: 'owner' as const,
  agentIds: [],
};
it('maps original public-output samples, preserves unknown data and generates resume argv for all adapter entries', () => {
  const samples: Record<string, any> = {
    claude: {
      type: 'assistant',
      session_id: 's',
      message: { content: [{ type: 'text', text: 'OK' }] },
    },
    codex: { type: 'item.completed', item: { type: 'agent_message', text: 'OK' } },
    gemini: { type: 'message', role: 'assistant', content: 'OK' },
    opencode: { type: 'text', part: { text: 'OK' } },
    acp: {
      method: 'session/update',
      params: {
        update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'OK' } },
      },
    },
  };
  expect(adapters).toHaveLength(11);
  expect(parseAdapterEvent('codex', 'null')[0].type).toBe('raw');
  for (const a of adapters) {
    const events = parseAdapterEvent(
      a.format,
      a.format === 'text' ? 'OK' : JSON.stringify(samples[a.format]),
    );
    expect(events.some((e) => e.type === 'delta' && e.text.trim() === 'OK')).toBe(true);
    expect(
      adapterArgs(a, 'fixture', a.resume.length ? 'session' : undefined).every(
        (s) => !s.includes('{prompt}'),
      ),
    ).toBe(true);
    if (a.format !== 'text')
      expect(parseAdapterEvent(a.format, '{"future":"inert"}')[0].type).toBe('raw');
  }
});
it('runs an actual public-stream child and maps session/text/usage/raw/finish without a vendor binary', async () => {
  const script = join(dir, 'fixture.cjs');
  writeFileSync(
    script,
    `for(const e of [{type:'thread.started',thread_id:'s1'},{type:'item.completed',item:{type:'agent_message',text:'OK'}},{future:true},{type:'turn.completed',usage:{input_tokens:3,output_tokens:1}}])console.log(JSON.stringify(e));`,
  );
  const events: any[] = [];
  await runJsonLines(
    {
      id: 'fixture',
      adapterId: 'codex',
      name: 'fixture',
      command: process.execPath,
      args: [script],
      enabled: true,
      models: ['default'],
      versionArgs: [],
      modelsArgs: [],
    },
    { prompt: 'safe' },
    (e) => events.push(e),
    new AbortController().signal,
  );
  expect(events.map((e) => e.type)).toEqual(['session', 'delta', 'raw', 'usage', 'finish']);
});
it('performs bidirectional ACP initialization/session/prompt and refuses client permissions', async () => {
  const script = join(dir, 'acp.cjs');
  writeFileSync(
    script,
    `const rl=require('readline').createInterface({input:process.stdin});rl.on('line',l=>{const e=JSON.parse(l);if(e.id===1)console.log(JSON.stringify({jsonrpc:'2.0',id:1,result:{protocolVersion:1}}));if(e.id===2)console.log(JSON.stringify({jsonrpc:'2.0',id:2,result:{sessionId:'fixture-acp'}}));if(e.id===3){console.log(JSON.stringify({jsonrpc:'2.0',method:'session/update',params:{update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'OK'}}}}));console.log(JSON.stringify({jsonrpc:'2.0',id:3,result:{stopReason:'end_turn'}}));}});`,
  );
  const events: any[] = [];
  await runJsonLines(
    {
      id: 'acp',
      adapterId: 'acp',
      name: 'fixture',
      command: process.execPath,
      args: [script],
      enabled: true,
      models: ['default'],
      versionArgs: [],
      modelsArgs: [],
    },
    { prompt: 'safe' },
    (e) => events.push(e),
    new AbortController().signal,
  );
  expect(events.map((e) => e.type)).toEqual(['session', 'delta', 'finish']);
});
it('authenticates backup encryption, schedules retention and validates restores without mutating the live store', async () => {
  const encoded = sealBackup('{"value":1}', 'fixture password long');
  expect(openBackup(encoded, 'fixture password long')).toEqual({ value: 1 });
  expect(() => openBackup(encoded, 'wrong')).toThrow();
  registerBackup(core);
  const ops = new Operations(core);
  try {
    core.store.put('operations', {
      id: 'backup',
      interval: 'daily',
      retention: 2,
      encrypted: false,
      nextAt: 1,
    });
    await core.execute('agent.create', { name: 'Kept' });
    ops.tick(100);
    ops.backup(200);
    ops.backup(300);
    expect(ops.status().files).toHaveLength(2);
    expect(ops.dryrun('backup-300.json').valid).toBe(true);
    expect(core.snapshot().agents).toHaveLength(1);
    expect(() => ops.dryrun('../agentdesk.db')).toThrow();
    expect(await core.execute('operations.integrity')).toEqual({ ok: true });
  } finally {
    ops.close();
  }
});
it('pairs extension once, rejects expired/revoked credentials, and keeps grants explicit', async () => {
  const service = new ExtensionService(core);
  const code = await actors.run(owner, () => core.execute('extension.code'));
  const paired = service.pair(code.code);
  expect(() => service.pair(code.code)).toThrow();
  expect(service.device(paired.token).grants).toEqual([]);
  await actors.run(owner, () =>
    core.execute('extension.grant', {
      id: paired.id,
      origin: 'https://example.org',
      allowed: true,
    }),
  );
  expect(service.device(paired.token).grants).toEqual(['https://example.org']);
  await core.execute('extension.revoke', { id: paired.id });
  expect(() => service.device(paired.token)).toThrow();
});
it('generates encrypted VAPID keys, enforces device ownership/endpoint policy and quiet hours through a push fixture', async () => {
  const send = vi.fn(async () => ({ statusCode: 201, body: '', headers: {} }));
  const p = new PushService(core, secrets, send as any);
  expect(JSON.stringify(core.store.all('secrets'))).not.toContain('privateKey');
  const device = await actors.run(owner, () =>
    core.execute('push.subscribe', {
      endpoint: 'https://fcm.googleapis.com/fake',
      keys: { p256dh: 'fixture', auth: 'fixture' },
      name: 'test',
    }),
  );
  await expect(
    actors.run({ ...owner, id: 'other' }, () => core.execute('push.test', { id: device.id })),
  ).rejects.toThrow();
  await actors.run(owner, () => core.execute('push.test', { id: device.id }));
  expect(send).toHaveBeenCalledTimes(1);
  core.store.put('userPreferences', {
    id: owner.id,
    notifications: { rules: [{ event: 'complete', enabled: false }] },
  });
  await actors.run(owner, () => core.execute('push.test', { id: device.id }));
  expect(send).toHaveBeenCalledTimes(1);
  await expect(
    actors.run(owner, () =>
      core.execute('push.subscribe', {
        endpoint: 'http://127.0.0.1/private',
        keys: { p256dh: 'x', auth: 'x' },
        name: 'bad',
      }),
    ),
  ).rejects.toThrow();
  await actors.run(owner, () => core.execute('push.revoke', { id: device.id }));
  expect(core.store.all('pushDevices')).toHaveLength(0);
  void p;
});
it('routes allowlisted external threads idempotently, encrypts tokens and sends API-shaped fixture replies', async () => {
  const agent = await core.execute('agent.create', { name: 'Fixture' });
  const calls: any[] = [];
  const transport = vi.fn(async (url: any, input: any) => {
    calls.push({ url, body: JSON.parse(input.body) });
    return new Response(JSON.stringify({ ok: true, result: [] }), { status: 200 });
  });
  const m = new Messaging(core, secrets, transport as any);
  try {
    const saved = await core.execute('messaging.save', {
      kind: 'telegram',
      agentId: agent.id,
      token: 'fixture-connector',
      allowed: ['allowed'],
      destination: '42',
      enabled: true,
    });
    expect(JSON.stringify(core.store.all('messaging'))).not.toContain('fixture-connector');
    await expect(
      m.incoming(saved.id, { sender: 'denied', thread: '42', text: 'x', eventId: '1' }),
    ).rejects.toThrow();
    const event = { sender: 'allowed', thread: '42', text: 'hello', eventId: '1' };
    const delivery: any = await m.incoming(saved.id, event);
    expect(await m.incoming(saved.id, event)).toEqual({ duplicate: true });
    expect(core.snapshot().deliveries).toHaveLength(1);
    await m.complete({ ...delivery, status: 'complete' }, 'reply');
    expect(calls.find((c) => c.url.endsWith('/sendMessage')).body).toEqual({
      chat_id: '42',
      text: 'reply',
    });
    expect(await m.incoming(saved.id, { ...event, eventId: '2', text: 'stop' })).toEqual({
      stopped: true,
    });
    await core.execute('messaging.test', { id: saved.id });
    expect(calls.filter((c) => c.url.endsWith('/sendMessage')).at(-1).body.text).toContain(
      'connection test',
    );
  } finally {
    m.close();
  }
});
it('verifies signed channel manifests, refuses tampering/downgrade and rolls back a previously staged installer', async () => {
  const keys = generateKeyPairSync('ed25519'),
    publicKey = keys.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const bytes = Buffer.from('fixture installer');
  const fields = {
    version: 2,
    platform: process.platform,
    url: 'https://example.org/installer',
    size: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
  const m = {
    ...fields,
    signature: sign(null, Buffer.from(unsignedManifest(fields)), keys.privateKey).toString(
      'base64',
    ),
  };
  expect(verifyManifest(m, publicKey, 1, process.platform)).toBe(m);
  expect(
    (
      await checkUpdate(
        'https://updates.example.org/manifest',
        publicKey,
        1,
        process.platform,
        async () => new Response(JSON.stringify(m)) as any,
      )
    ).available,
  ).toBe(true);
  expect(() => verifyManifest({ ...m, version: 3 }, publicKey, 1, process.platform)).toThrow();
  expect(() => verifyManifest(m, publicKey, 2, process.platform)).toThrow();
  stageUpdate(dir, m, bytes);
  const next = Buffer.from('next');
  stageUpdate(
    dir,
    { ...m, size: next.length, sha256: createHash('sha256').update(next).digest('hex') },
    next,
  );
  expect(rollbackUpdate(dir)).toEqual(bytes);
  expect(readFileSync(join(dir, 'pending-installer'))).toEqual(bytes);
});

it('refuses remote HTTP, spoofed forwarding headers and mismatched origins unless a fixed trusted HTTPS proxy is configured', () => {
  const input = { host: 'workspace.example.org', address: '192.0.2.10', forwardedProto: 'https' };
  expect(remoteAccessAllowed(input, {})).toBe(false);
  expect(
    remoteAccessAllowed(input, { AGENTDESK_PUBLIC_ORIGIN: 'https://workspace.example.org' }),
  ).toBe(false);
  const env = {
    AGENTDESK_PUBLIC_ORIGIN: 'https://workspace.example.org',
    AGENTDESK_TRUSTED_PROXIES: '192.0.2.10',
  };
  expect(remoteAccessAllowed(input, env)).toBe(true);
  expect(remoteAccessAllowed({ ...input, forwardedProto: 'http' }, env)).toBe(false);
  expect(remoteAccessAllowed({ ...input, host: 'other.example.org' }, env)).toBe(false);
  expect(
    remoteAccessAllowed({ host: '127.0.0.1:3001', address: '127.0.0.1', forwardedProto: '' }, {}),
  ).toBe(true);
});
