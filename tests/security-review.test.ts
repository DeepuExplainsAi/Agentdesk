import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  mkdtempSync,
  rmSync,
  symlinkSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge, skillDocument } from '../server/knowledge';
import { registerSettings } from '../server/settings';
import { safePath } from '../server/safe-path';
import { apiBoundary, CommandGateway, WindowLimit } from '../server/api-security';
import { PublicError, publicMessage } from '../server/public-error';
import { childEnvironment } from '../server/child-environment';
import {
  isPublicAddress,
  pinnedLookup,
  resolvePublicUrl,
  customProviderFetch,
} from '../server/network-policy';
let core: Core, dir: string, outside: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-review-'));
  outside = mkdtempSync(join(tmpdir(), 'ad-outside-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  registerKnowledge(core, secrets);
  registerSettings(core);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  rmSync(outside, { recursive: true, force: true });
});
it('parameterizes SQL values, including collection names, and rejects inherited command names', async () => {
  const name = "'); DROP TABLE documents; --";
  const agent = await core.execute('agent.create', { name });
  expect(core.snapshot().agents[0].name).toBe(name);
  expect(core.store.get("agents' OR 1=1 --", agent.id)).toBeUndefined();
  for (const command of ['toString', 'constructor', '__proto__'])
    await expect(core.execute(command)).rejects.toThrow('Unknown command');
  expect(core.store.all('agents')).toHaveLength(1);
});
it('refuses parent escapes, absolute escapes and dangling symlinks', () => {
  expect(() => safePath(dir, '../secret')).toThrow('outside');
  expect(() => safePath(dir, outside)).toThrow('outside');
  symlinkSync(join(outside, 'absent'), join(dir, 'dangling'));
  expect(() => safePath(dir, 'dangling', 'file')).toThrow('Symbolic');
});
it('blocks an Agents directory symlink before agent creation', async () => {
  symlinkSync(outside, join(dir, 'Agents'));
  await expect(core.execute('agent.create', { name: 'A' })).rejects.toThrow('Symbolic');
  expect(core.snapshot().agents).toHaveLength(0);
});
it.each(['.agents', 'local-skills'])(
  'blocks skill directory symlink at %s without outside writes',
  async (target) => {
    const a = await core.execute('agent.create', { name: 'A' });
    const path = target === 'local-skills' ? join(dir, target) : join(dir, 'Agents', a.id, target);
    symlinkSync(outside, path);
    await expect(
      core.execute('skill.save', {
        name: 'safe-skill',
        description: 'Review',
        content: 'hello',
        agentIds: [a.id],
      }),
    ).rejects.toThrow('Symbolic');
    expect(core.snapshot().skills).toHaveLength(0);
    expect(existsSync(join(outside, 'skills'))).toBe(false);
  },
);
it('blocks final and temporary symlinks, and lock files, before modifying managed skill data', async () => {
  const a = await core.execute('agent.create', { name: 'A' });
  const s = await core.execute('skill.save', {
    name: 'safe-skill',
    description: 'Review',
    content: 'original',
    agentIds: [a.id],
  });
  const sentinel = join(outside, 'sentinel');
  writeFileSync(sentinel, 'unchanged');
  const path = join(dir, 'Agents', a.id, '.agents', 'skills', 'safe-skill', 'SKILL.md');
  for (const suffix of ['.partial', '']) {
    if (!suffix) rmSync(path);
    symlinkSync(sentinel, path + suffix);
    await expect(core.execute('skill.save', { ...s, content: 'overwrite' })).rejects.toThrow(
      'Symbolic',
    );
    expect(readFileSync(sentinel, 'utf8')).toBe('unchanged');
    rmSync(path + suffix);
    if (!suffix) writeFileSync(path, skillDocument(s));
  }
  const lock = join(dir, 'Agents', a.id, '.agentdesk', 'skills-lock.json.partial');
  symlinkSync(sentinel, lock);
  await expect(core.execute('skill.delete', { id: s.id })).rejects.toThrow('Symbolic');
  expect(existsSync(path)).toBe(true);
});
it('requires plain filenames, valid padded base64, and honest decoded attachment sizes', async () => {
  const a = await core.execute('agent.create', { name: 'A' });
  const attachment = { name: 'note.txt', size: 1, content: 'data:text/plain;base64,QQ==' };
  for (const bad of [
    { ...attachment, name: '../../secret' },
    { ...attachment, name: '..\\secret' },
    { ...attachment, size: 0 },
    { ...attachment, content: 'data:text/plain;base64,QQ=' },
    { ...attachment, size: 1000001 },
  ])
    await expect(
      core.execute('message.send', {
        agentId: a.id,
        clientMessageId: 'bad',
        text: 'test',
        attachments: [bad],
      }),
    ).rejects.toThrow();
  await core.execute('message.send', {
    agentId: a.id,
    clientMessageId: 'valid',
    text: 'test',
    attachments: [attachment],
  });
  expect(core.snapshot().messages).toHaveLength(1);
});
it('binds client-message replay to attachments, reply target and sender', async () => {
  const a = await core.execute('agent.create', { name: 'A' });
  const input = { agentId: a.id, clientMessageId: 'replay', text: 'hello' };
  await core.execute('message.send', input);
  await expect(
    core.execute('message.send', {
      ...input,
      attachments: [{ name: 'a.txt', size: 1, content: 'data:text/plain;base64,QQ==' }],
    }),
  ).rejects.toThrow('already used');
  await expect(core.execute('message.send', { ...input, replyTo: 'other' })).rejects.toThrow();
  expect(core.snapshot().messages).toHaveLength(1);
});
it('filters all child environment credentials, not only OpenRouter', () => {
  const env = childEnvironment({
    PATH: '/bin',
    HOME: '/safe',
    OPENROUTER_API_KEY: 'secret',
    AWS_SECRET_ACCESS_KEY: 'cloud',
    GITHUB_TOKEN: 'token',
    HTTPS_PROXY: 'http://user:secret@host',
    AGENTDESK_DEMO_DELAY_MS: '120',
  });
  expect(env).toEqual({ PATH: '/bin', HOME: '/safe', AGENTDESK_DEMO_DELAY_MS: '120' });
  const source = readFileSync('server/runtime.ts', 'utf8');
  expect(source).toContain('shell: false');
  expect(source).toContain("new URL('./demo-provider.mjs'");
});
it('does not disclose raw OS, crypto, JSON or upstream errors', () => {
  for (const value of [
    new Error('EACCES /private/key sk-secret'),
    new SyntaxError('secret raw response'),
    new Error('Unsupported state or unable to authenticate data'),
  ])
    expect(publicMessage(value)).not.toContain(value.message);
  expect(publicMessage(new PublicError('Provider is disabled'))).toBe('Provider is disabled');
});
it('keeps receipt hashes/keys, provider keys and vault values out of snapshots and exports', async () => {
  await core.execute('vault.save', {
    name: 'Secret',
    kind: 'apiKey',
    secret: 'vault-fixture',
    notes: 'private-notes',
  });
  secrets.set('provider-fixture', 'provider-fixture-key');
  const gateway = new CommandGateway(core, secrets);
  await gateway.execute('agent.create', { name: 'A' }, 'create-once');
  const payload = JSON.stringify([core.snapshot(), await core.execute('workspace.export')]);
  for (const text of [
    'vault-fixture',
    'private-notes',
    'provider-fixture-key',
    'commandReceipts',
    'fingerprint',
    secrets.get('command-receipt-key')!,
  ])
    expect(payload).not.toContain(text);
});
it('rejects loopback, link-local, private, multicast, reserved and mapped addresses', async () => {
  for (const address of [
    '0.0.0.0',
    '127.0.0.1',
    '10.0.0.1',
    '100.100.100.200',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '198.18.1.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
    'fe80::1',
    '2001:db8::1',
    '2002:7f00:1::',
  ])
    expect(isPublicAddress(address), address).toBe(false);
  expect(isPublicAddress('8.8.8.8')).toBe(true);
  expect(isPublicAddress('2606:4700:4700::1111')).toBe(true);
  for (const url of [
    'http://2130706433/v1',
    'http://0x7f000001/v1',
    'https://[::ffff:127.0.0.1]/v1',
  ])
    await expect(resolvePublicUrl(url)).rejects.toThrow('blocked');
});
it('rejects mixed public/private DNS answers and resolves public destinations once', async () => {
  const resolver = vi.fn().mockResolvedValue([
    { address: '8.8.8.8', family: 4 },
    { address: '127.0.0.1', family: 4 },
  ]);
  await expect(resolvePublicUrl('https://provider.example/v1', resolver)).rejects.toThrow(
    'blocked',
  );
  resolver.mockResolvedValue([{ address: '8.8.8.8', family: 4 }]);
  expect((await resolvePublicUrl('https://provider.example/v1', resolver)).addresses).toEqual([
    { address: '8.8.8.8', family: 4 },
  ]);
  expect(resolver).toHaveBeenCalledWith('provider.example', { all: true, verbatim: true });
  const callback = vi.fn();
  pinnedLookup({ address: '8.8.8.8', family: 4 })(
    'attacker-changed-dns.example',
    { family: 4 },
    callback,
  );
  expect(callback).toHaveBeenCalledWith(null, '8.8.8.8', 4);
});
it('blocks custom HTTP/private destinations before dispatch by default; local services need host opt-in', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '');
  const dispatch = vi.fn().mockResolvedValue(new Response('{}'));
  vi.stubGlobal('fetch', dispatch);
  await expect(customProviderFetch('http://127.0.0.1:9000/v1')).rejects.toThrow('HTTPS');
  await expect(customProviderFetch('https://127.0.0.1/v1')).rejects.toThrow('blocked');
  expect(dispatch).not.toHaveBeenCalled();
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  await customProviderFetch('http://127.0.0.1:9000/v1');
  expect(dispatch).toHaveBeenCalledWith('http://127.0.0.1:9000/v1', { redirect: 'error' });
});
function boundary(headers: Record<string, string> = {}, method = 'POST', path = '/command') {
  const token = 'a'.repeat(64);
  let status = 200,
    body: any;
  const res: any = {
    status(n: number) {
      status = n;
      return this;
    },
    json(value: unknown) {
      body = value;
      return this;
    },
    cookie: vi.fn(),
    setHeader: vi.fn(),
  };
  let next = false;
  apiBoundary(token)(
    {
      method,
      path,
      get: (name: string) =>
        ({
          host: 'localhost:3010',
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
          ...headers,
        })[name.toLowerCase()],
      is: () => (headers['content-type'] ? headers['content-type'] === 'application/json' : true),
    } as any,
    res,
    () => {
      next = true;
    },
  );
  return { status, body, next, res };
}
it('enforces host, origin including scheme, fetch metadata and JSON-only commands', () => {
  expect(boundary({ host: 'evil.test' }).status).toBe(403);
  for (const origin of ['null', 'https://evil.test', 'https://localhost:3010'])
    expect(boundary({ origin }).status).toBe(403);
  expect(boundary({ 'sec-fetch-site': 'cross-site' }).status).toBe(403);
  expect(boundary({ 'content-type': 'text/plain' }).status).toBe(415);
  expect(boundary({ origin: 'http://localhost:3010' }).next).toBe(true);
});
it('handles malformed multibyte credentials safely and requires Origin for cookie writes', () => {
  expect(boundary({ authorization: 'Bearer ' + 'é'.repeat(64) }).status).toBe(401);
  expect(
    boundary({ authorization: '', cookie: 'agentdesk_session=' + 'a'.repeat(64) }).status,
  ).toBe(403);
  expect(
    boundary({
      authorization: '',
      cookie: 'agentdesk_session=' + 'a'.repeat(64),
      origin: 'http://localhost:3010',
    }).next,
  ).toBe(true);
  const session = boundary({}, 'GET', '/session');
  expect(session.res.cookie).toHaveBeenCalledWith(
    'agentdesk_session',
    expect.any(String),
    expect.objectContaining({ httpOnly: true, sameSite: 'strict', path: '/api' }),
  );
});
it('has bounded rate windows which reset after the interval', () => {
  const limiter = new WindowLimit(2, 1000);
  expect(limiter.take(1000)).toBe(true);
  expect(limiter.take(1001)).toBe(true);
  expect(limiter.take(1002)).toBe(false);
  expect(limiter.take(2000)).toBe(true);
});
it('deduplicates concurrent mutations and retains receipts across gateway restart; rejects changed input', async () => {
  let gateway = new CommandGateway(core, secrets);
  const result = await Promise.all([
    gateway.execute('agent.create', { name: 'A' }, 'once'),
    gateway.execute('agent.create', { name: 'A' }, 'once'),
  ]);
  expect(result[0]).toEqual(result[1]);
  expect(core.snapshot().agents).toHaveLength(1);
  gateway = new CommandGateway(core, secrets);
  expect(await gateway.execute('agent.create', { name: 'A' }, 'once')).toEqual(result[0]);
  await expect(gateway.execute('agent.create', { name: 'B' }, 'once')).rejects.toThrow(
    'different input',
  );
  await expect(gateway.execute('agent.create', { name: 'A' }, '../bad')).rejects.toThrow(
    'request id',
  );
});
it('bounds concurrent costly commands and frees slots after failures', async () => {
  const gateway = new CommandGateway(core, secrets);
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => (finish = resolve));
  core.handlers.set('provider.probe', async () => {
    await wait;
    throw new PublicError('Not connected');
  });
  const jobs = Array.from({ length: 4 }, (_, i) =>
    gateway.execute('provider.probe', { id: 'p-' + i }).catch(() => null),
  );
  await expect(gateway.execute('provider.probe', { id: 'overflow' })).rejects.toThrow('concurrent');
  finish();
  await Promise.all(jobs);
  await expect(gateway.execute('provider.probe', { id: 'after' })).rejects.toThrow('Not connected');
});

it('enforces middleware quotas across different claimed client IPs', () => {
  const token = 'a'.repeat(64),
    middleware = apiBoundary(token);
  let status = 200,
    next = 0;
  const res: any = {
    status(n: number) {
      status = n;
      return this;
    },
    json() {
      return this;
    },
    setHeader: vi.fn(),
  };
  for (let i = 0; i < 301; i++)
    middleware(
      {
        method: 'POST',
        path: '/command',
        get: (name: string) =>
          ({
            host: 'localhost:3010',
            authorization: 'Bearer ' + token,
            'x-forwarded-for': `10.0.${i}.1`,
          })[name.toLowerCase() as 'host'],
        is: () => true,
      } as any,
      res,
      () => {
        next++;
      },
    );
  expect(next).toBe(300);
  expect(status).toBe(429);
  expect(res.setHeader).toHaveBeenCalledWith('Retry-After', '60');
});

it('accepts a full-size valid attachment without a recursive base64 regex', async () => {
  const a = await core.execute('agent.create', { name: 'A' });
  const content =
    'data:application/octet-stream;base64,' + Buffer.alloc(1000000, 1).toString('base64');
  await core.execute('message.send', {
    agentId: a.id,
    text: 'large but bounded',
    clientMessageId: 'max-file',
    attachments: [{ name: 'file.bin', size: 1000000, content }],
  });
  expect(core.getMessage(core.snapshot().deliveries[0].id).attachments?.[0].size).toBe(1000000);
});
