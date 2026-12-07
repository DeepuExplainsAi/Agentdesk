import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  deterministicRoute,
  mentionedMembers,
  parseRoutingAnswer,
  resumeRoot,
} from '../../shared/channel-routing.ts';
import { challengeState, rejectConsent, safeTabUrl } from '../../server/browser-depth.ts';
import { beginWorkStep, inputShape } from '../../server/work-steps.ts';
import { RuntimeReleaseManager, verifyRuntime } from '../../server/runtime-release.ts';
import { AccountRenewal } from '../../server/account-renewal.ts';
import { TeamLedger } from '../../server/team-depth.ts';
import { sidebarPreview, hiddenQuietMessage } from '../../shared/quiet-run.ts';
import { languageNames, persistLanguage, languageDirection } from '../../shared/languages.ts';
import { remainingShare, limitFromHeaders } from '../../shared/provider-limits.ts';
const members = [
  { id: 'lead', name: 'Robin' },
  { id: 'a', name: 'Nora', title: 'Numbers' },
  { id: 'b', name: 'Ann', title: 'Writing' },
];
const base = { text: 'Investigate this request', members, tasks: [], leadId: 'lead' };
for (const [name, input, expected] of [
  ['selected recipient wins', { ...base, text: '@everyone', recipientId: 'a' }, ['a']],
  ['reply attached task', { ...base, replyAgentId: 'b' }, ['b']],
  [
    'single open task follows up',
    { ...base, tasks: [{ id: 't', agentId: 'a', status: 'running' }] },
    ['a'],
  ],
  [
    'two open tasks need lead routing',
    {
      ...base,
      tasks: [
        { agentId: 'a', status: 'running' },
        { agentId: 'b', status: 'queued' },
      ],
    },
    undefined,
  ],
  ['single member never idles', { ...base, members: [members[1]] }, ['a']],
  ['greeting lead only', { ...base, text: 'Hello!' }, ['lead']],
  ['typed mention', { ...base, text: 'Please @Nora, check' }, ['a']],
  ['leading mention', { ...base, text: 'Ann: write a summary' }, ['b']],
  ['everyone no routing turn', { ...base, text: '@everyone review' }, ['lead', 'a', 'b']],
  ['available named member never idle', { ...base, text: 'Could Nora handle this?' }, ['a']],
  ['name substring never selects', { ...base, text: 'Annual review' }, undefined],
])
  test('routing: ' + name, () => assert.deepEqual(deterministicRoute(input), expected));
test('routing rejects unavailable selected member', () =>
  assert.throws(() => deterministicRoute({ ...base, recipientId: 'missing' })));
test('mentions match complete names including punctuation', () => {
  assert.deepEqual(mentionedMembers('@NoraExtra', members), []);
  assert.deepEqual(mentionedMembers('@Nora and @Ann', members), ['a', 'b']);
});
test('strict routing schema rejects extra keys, duplicate, empty and foreign IDs', () => {
  for (const value of [
    '[]',
    '{"recipients":[]}',
    '{"recipients":["a","a"]}',
    '{"recipients":["absent"]}',
    '{"recipients":["a"],"tool":"x"}',
  ])
    assert.deepEqual(
      parseRoutingAnswer(
        value,
        members.map((m) => m.id),
        'lead',
      ),
      ['lead'],
    );
  assert.deepEqual(
    parseRoutingAnswer(
      '{"recipients":["b"]}',
      members.map((m) => m.id),
      'lead',
    ),
    ['b'],
  );
});
test('resume uses newest stopped root of latest request before a newer error', () => {
  const tasks = [
    { id: 'old', requestId: 'old', status: 'stopped', createdAt: 1 },
    { id: 'stop', requestId: 'new', status: 'stopped', createdAt: 2 },
    { id: 'error', requestId: 'new', status: 'error', createdAt: 3 },
  ];
  assert.equal(resumeRoot(tasks).id, 'stop');
  assert.equal(resumeRoot(tasks.filter((t) => t.id !== 'stop')).id, 'error');
  assert.equal(
    resumeRoot([...tasks, { id: 'done', requestId: 'latest', status: 'complete', createdAt: 4 }]),
    undefined,
  );
});
function fakeConsent(buttons) {
  const result = {
    count: async () => buttons.length,
    nth: (i) => ({
      isVisible: async () => buttons[i].visible,
      isEnabled: async () => true,
      click: async () => {
        if (/accept/i.test(buttons[i].name)) throw Error('accept forbidden');
        buttons[i].clicked = true;
      },
    }),
  };
  return { locator: () => ({ filter: () => ({ getByRole: () => result }) }) };
}
test('consent never clicks hidden buttons or a tab in human use', async () => {
  const buttons = [
    { name: 'Reject all', visible: false },
    { name: 'Reject all', visible: true },
  ];
  await rejectConsent(fakeConsent(buttons), () => true);
  assert.ok(buttons.every((b) => !b.clicked));
  await rejectConsent(fakeConsent(buttons), () => false);
  assert.equal(buttons[0].clicked, undefined);
  assert.equal(buttons[1].clicked, true);
});
test('challenge reports cleared/checking/needs-user without solving', () => {
  assert.equal(challengeState('ordinary page', false), 'cleared');
  assert.equal(challengeState('Checking your browser', false), 'checking');
  assert.equal(challengeState('Verify you are human', false), 'needs-user');
  assert.equal(challengeState('challenge iframe', true), 'needs-user');
});
test('private popup metadata strips code, state, fragment and credentials', () => {
  assert.equal(
    safeTabUrl('https://fixture.test/callback?code=private&state=private#access_token=private'),
    'https://fixture.test/callback',
  );
  assert.equal(safeTabUrl('data:private'), 'about:blank');
});
test('ordered trace persists structure/outcome/duration without sensitive values', async () => {
  let d = { id: 'turn' };
  const core = {
    getDelivery: () => structuredClone(d),
    delivery: (row) => {
      d = structuredClone(row);
    },
  };
  const a = beginWorkStep(core, 'turn', 'lookup', {
      query: 'private text',
      token: 'private-token',
    }),
    b = beginWorkStep(core, 'turn', 'action', { items: [{ name: 'private' }] });
  b('error');
  a('done');
  a('error');
  assert.deepEqual(
    d.workSteps.map((s) => s.sequence),
    [1, 2],
  );
  assert.deepEqual(
    d.workSteps.map((s) => s.outcome),
    ['done', 'error'],
  );
  assert.ok(d.workSteps.every((s) => s.durationMs >= 0));
  assert.ok(!JSON.stringify(d).includes('private text'));
  assert.ok(!JSON.stringify(d).includes('private-token'));
  assert.equal(inputShape(null), 'null');
  assert.equal(inputShape('secret'), 'string');
});
test('fully quiet runs restore prior preview and exclude pending answers', () => {
  const messages = [
    { id: 'before', agentId: 'a', text: 'Prior preview' },
    { id: 'run', agentId: 'a', text: 'Routine prompt' },
    { id: 'answer', deliveryId: 'run', agentId: 'a', text: 'Same answer' },
  ];
  for (const flag of ['quietPending', 'quiet']) {
    const deliveries = [{ id: 'run', [flag]: true }];
    assert.equal(sidebarPreview(messages, deliveries, 'a'), 'Prior preview');
    assert.equal(hiddenQuietMessage(messages[1], deliveries), true);
  }
  assert.equal(sidebarPreview(messages, [{ id: 'run', quiet: false }], 'a'), 'Same answer');
});
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
function release() {
  const root = mkdtempSync(join(tmpdir(), 'depth-release-')),
    file = 'fake.mjs',
    bytes = 'console.log("fixture-version")';
  writeFileSync(join(root, file), bytes);
  return { root, pin: { version: '1.0', executable: file, files: { [file]: sha(bytes) } } };
}
test('runtime verifies every file and refuses tampering, traversal and blocklist', () => {
  const candidate = release();
  try {
    assert.ok(verifyRuntime(candidate.root, candidate.pin, [], 'local').endsWith('fake.mjs'));
    assert.throws(() =>
      verifyRuntime(candidate.root, candidate.pin, [{ id: 'local', version: '1.0' }], 'local'),
    );
    assert.throws(
      () =>
        verifyRuntime(
          candidate.root,
          {
            ...candidate.pin,
            files: {
              ...candidate.pin.files,
              'nested/../fake.mjs': candidate.pin.files['fake.mjs'],
            },
          },
          [],
          'local',
        ),
      /Invalid pinned file/,
    );
    writeFileSync(join(candidate.root, 'fake.mjs'), 'modified');
    assert.throws(() => verifyRuntime(candidate.root, candidate.pin, [], 'local'), /hash/);
  } finally {
    rmSync(candidate.root, { recursive: true, force: true });
  }
});
test('runtime candidate holds turns, exposes states, activates fake CLI then rolls back failed probe', async () => {
  const first = release(),
    second = release();
  let active;
  const states = [],
    holds = [];
  const manager = new RuntimeReleaseManager({
    blocked: () => [],
    active: () => active,
    save: (_id, value) => {
      active = value;
    },
    state: (_id, state) => states.push(state),
    hold: (_id, hold) => holds.push(hold),
    idle: async () => {},
  });
  try {
    await manager.activate(
      'local',
      async () => first,
      async (executable) =>
        assert.match(
          execFileSync(process.execPath, [executable], { encoding: 'utf8' }),
          /fixture-version/,
        ),
    );
    assert.deepEqual(states, ['downloading', 'finishing', 'active']);
    assert.deepEqual(holds, [true, false]);
    assert.equal(
      JSON.parse(readFileSync(join(first.root, 'pinned-version.json'), 'utf8')).version,
      '1.0',
    );
    await assert.rejects(
      manager.activate(
        'local',
        async () => second,
        async () => {
          throw Error('bad candidate');
        },
      ),
    );
    assert.equal(active.root, first.root);
    assert.equal(holds.at(-1), false);
  } finally {
    for (const r of [first, second]) rmSync(r.root, { recursive: true, force: true });
  }
});
test('runtime refuses concurrent activation and always releases hold', async () => {
  const r = release();
  let finish;
  const latch = new Promise((res) => (finish = res));
  let held = false;
  const manager = new RuntimeReleaseManager({
    blocked: () => [],
    active: () => undefined,
    save: () => {},
    state: () => {},
    hold: (_id, v) => (held = v),
    idle: () => latch,
  });
  try {
    const pending = manager.activate(
      'local',
      async () => r,
      async () => {},
    );
    await assert.rejects(
      manager.activate(
        'local',
        async () => r,
        async () => {},
      ),
      /already/,
    );
    assert.equal(held, true);
    finish();
    await pending;
    assert.equal(held, false);
  } finally {
    rmSync(r.root, { recursive: true, force: true });
  }
});
function accountFixture(transport) {
  const records = new Map([
      [
        'one',
        {
          id: 'one',
          serverId: 'server',
          expiresAt: 1001,
          tokenUrl: 'http://fixture/token',
          clientId: 'fixture',
          revokeUrl: 'http://fixture/revoke',
        },
      ],
    ]),
    tokens = new Map([
      ['mcp-account-one', 'old'],
      ['mcp-refresh-one', 'refresh'],
    ]);
  const renewal = new AccountRenewal({
    get: (id) => records.get(id),
    save: (a) => records.set(a.id, a),
    now: () => 1000,
    vault: {
      get: (k) => tokens.get(k),
      set: (k, v) => tokens.set(k, v),
      remove: (k) => tokens.delete(k),
    },
    transport,
  });
  return { renewal, records, tokens };
}
test('renewal: refresh before use rotates tokens without touching other account', async () => {
  let calls = 0;
  const fixture = accountFixture(async () => {
    calls++;
    return new Response(
      JSON.stringify({ access_token: 'new', refresh_token: 'new-refresh', expires_in: 3600 }),
    );
  });
  fixture.tokens.set('mcp-account-two', 'other');
  assert.equal(await fixture.renewal.beforeUse('one'), 'renewed');
  assert.equal(fixture.tokens.get('mcp-account-one'), 'new');
  assert.equal(fixture.tokens.get('mcp-account-two'), 'other');
  assert.equal(await fixture.renewal.beforeUse('one'), undefined);
  assert.equal(calls, 1);
});
test('renewal: invalid grant needs sign-in; network error leaves account unchanged', async () => {
  const invalid = accountFixture(async () => new Response('{}', { status: 400 }));
  assert.equal(await invalid.renewal.beforeUse('one'), 'sign-in needed');
  assert.equal(invalid.records.get('one').signInNeeded, true);
  const network = accountFixture(async () => {
    throw Error('offline fixture');
  });
  const before = JSON.stringify([...network.records]);
  assert.equal(await network.renewal.beforeUse('one'), 'unchanged on network error');
  assert.equal(JSON.stringify([...network.records]), before);
  assert.equal(network.tokens.get('mcp-account-one'), 'old');
});
test('renewal coalesces concurrent use and sign-out revokes best effort', async () => {
  let calls = 0;
  const fixture = accountFixture(async () => {
    calls++;
    return new Response(JSON.stringify({ access_token: 'new', expires_in: 3600 }));
  });
  assert.deepEqual(
    await Promise.all([fixture.renewal.beforeUse('one'), fixture.renewal.beforeUse('one')]),
    ['renewed', 'renewed'],
  );
  assert.equal(calls, 1);
  await fixture.renewal.revoke('one');
  assert.equal(calls, 2);
  assert.equal(fixture.tokens.size, 0);
  const offline = accountFixture(async () => {
    throw Error('offline');
  });
  await offline.renewal.revoke('one');
  assert.equal(offline.tokens.size, 0);
});
class MemoryData {
  data = new Map();
  get(c, id) {
    return this.data.get(c + ':' + id);
  }
  all(c) {
    return [...this.data].filter(([k]) => k.startsWith(c + ':')).map(([, v]) => v);
  }
  put(c, value) {
    this.data.set(c + ':' + value.id, value);
    return value;
  }
}
test('team: presence expires, busy dominates live sessions, typing expires', () => {
  let now = 1000;
  const ledger = new TeamLedger(
    new MemoryData(),
    () => ['a', 'b'].map((id) => ({ id, name: id })),
    () => now,
  );
  ledger.heartbeat('a', 'session', 'online');
  ledger.heartbeat('b', 'online-session', 'online');
  ledger.heartbeat('b', 'session', 'busy');
  assert.deepEqual(
    ledger.state('a').members.map((m) => m.status),
    ['online', 'busy'],
  );
  ledger.typing('b', 'a', true);
  assert.deepEqual(ledger.state('a', 'b').typing, ['b']);
  now += 6000;
  assert.deepEqual(ledger.state('a', 'b').typing, []);
  now += 45000;
  assert.deepEqual(
    ledger.state('a').members.map((m) => m.status),
    ['offline', 'offline'],
  );
});
test('team: private direct messages, idempotency, monotonic read cursor and membership refusal', () => {
  const ledger = new TeamLedger(new MemoryData(), () =>
    ['a', 'b', 'c'].map((id) => ({ id, name: id })),
  );
  ledger.send('a', 'b', 'hello', 'request');
  ledger.send('a', 'b', 'hello', 'request');
  assert.equal(ledger.state('b', 'a').messages.length, 1);
  assert.equal(ledger.state('c', 'a').messages.length, 0);
  ledger.read('b', 'a', 1);
  ledger.read('b', 'a', 0);
  assert.equal(ledger.state('a', 'b').reads[0].sequence, 1);
  assert.throws(() => ledger.send('a', 'c', 'changed', 'request'));
  assert.throws(() => ledger.state('missing', 'a'));
});
test('all twelve language choices persist; Arabic sets RTL and switching restores LTR', () => {
  const values = new Map(),
    storage = { setItem: (k, v) => values.set(k, v) },
    root = { lang: '', dir: '' };
  assert.equal(Object.keys(languageNames).length, 12);
  for (const language of Object.keys(languageNames)) {
    persistLanguage(language, storage, root);
    assert.equal(values.get('agentdesk:language'), language);
    assert.equal(root.dir, languageDirection(language));
  }
  persistLanguage('ar', storage, root);
  assert.equal(root.dir, 'rtl');
  persistLanguage('en', storage, root);
  assert.equal(root.dir, 'ltr');
  assert.throws(() => persistLanguage('unsupported', storage, root));
});
test('twelve catalogs have matching interpolation keys and nonempty generated labels', () => {
  const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
  for (const language of Object.keys(languageNames)) {
    const catalog = JSON.parse(readFileSync('src/locales/' + language + '.json', 'utf8'));
    assert.deepEqual(Object.keys(catalog).sort(), Object.keys(en).sort());
    for (const [key, value] of Object.entries(catalog)) {
      assert.ok(value);
      assert.deepEqual(
        [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(),
        [...en[key].matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(),
      );
    }
  }
});
test('provider rings require reported finite limits, including honest zero remaining', () => {
  assert.equal(remainingShare(undefined), undefined);
  assert.equal(remainingShare({ total: 0, remaining: 0, reportedAt: 1000 }, 1000), undefined);
  assert.equal(remainingShare({ total: 10, remaining: 4, reportedAt: 1000 }, 1000), 0.4);
  assert.equal(remainingShare({ total: 10, remaining: 0, reportedAt: 1000 }, 1000), 0);
  assert.equal(remainingShare({ total: 10, remaining: 11, reportedAt: 1000 }, 1000), undefined);
  assert.equal(remainingShare({ total: 10, remaining: 4, reportedAt: 1000 }, 400000), undefined);
  assert.equal(limitFromHeaders(new Headers()), undefined);
  assert.equal(
    limitFromHeaders(
      new Headers({ 'x-ratelimit-limit-requests': '10', 'x-ratelimit-remaining-requests': '4' }),
      1000,
    ).remaining,
    4,
  );
});

test('packets name other answerers but deliver other replies only at a later request, once per cursor', async () => {
  const { memberPacket } = await import('../../shared/channel-packet.ts');
  const answerers = members;
  const replies = [{ id: 'reply', memberId: 'b', sequence: 1, text: 'private current answer' }];
  const first = memberPacket({ memberId: 'a', answerers, requestSequence: 1, cursor: 0, replies });
  assert.match(first.text, /Ann/);
  assert.ok(!first.text.includes('private current answer'));
  assert.deepEqual(first.messageIds, []);
  const next = memberPacket({
    memberId: 'a',
    answerers,
    requestSequence: 2,
    cursor: first.cursor,
    replies,
  });
  assert.deepEqual(next.messageIds, ['reply']);
  assert.match(next.text, /private current answer/);
  const consumed = memberPacket({
    memberId: 'a',
    answerers,
    requestSequence: 3,
    cursor: next.cursor,
    replies,
  });
  assert.deepEqual(consumed.messageIds, []);
});
test('named available member takes precedence over an unrelated open task', () => {
  assert.deepEqual(
    deterministicRoute({
      ...base,
      text: 'Nora please inspect this',
      tasks: [{ id: 'other', agentId: 'b', status: 'running' }],
    }),
    ['a'],
  );
});
test('root resume order is deterministic when two requests share a timestamp', () => {
  assert.equal(
    resumeRoot([
      { id: 'z', order: 1, createdAt: 1000, requestId: 'old', status: 'stopped' },
      { id: 'a', order: 2, createdAt: 1000, requestId: 'new', status: 'error' },
    ]).id,
    'a',
  );
});
test('team messages and read state survive a real local database reopen', async () => {
  const { Store } = await import('../../server/db.ts');
  const dir = mkdtempSync(join(tmpdir(), 'depth-team-'));
  let store = new Store(dir);
  try {
    let ledger = new TeamLedger(store, () => ['a', 'b'].map((id) => ({ id, name: id })));
    ledger.send('a', 'b', 'persisted local fixture', 'persist');
    ledger.read('b', 'a', 1);
    store.close();
    store = new Store(dir);
    ledger = new TeamLedger(store, () => ['a', 'b'].map((id) => ({ id, name: id })));
    assert.equal(ledger.state('a', 'b').messages[0].text, 'persisted local fixture');
    assert.equal(ledger.state('a', 'b').reads[0].sequence, 1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test('ordered work trace survives a real local database reopen', async () => {
  const { Store } = await import('../../server/db.ts');
  const dir = mkdtempSync(join(tmpdir(), 'depth-trace-'));
  let store = new Store(dir);
  try {
    store.put('fixtureTurns', { id: 'turn' });
    const adapter = {
      getDelivery: (id) => store.get('fixtureTurns', id),
      delivery: (row) => store.put('fixtureTurns', row),
    };
    beginWorkStep(adapter, 'turn', 'fixture_lookup', { secret: 'never persist this' })('done');
    store.close();
    store = new Store(dir);
    const row = store.get('fixtureTurns', 'turn');
    assert.equal(row.workSteps[0].outcome, 'done');
    assert.ok(!JSON.stringify(row).includes('never persist this'));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test('consent allowlist rejects accept and ambiguous controls', async () => {
  const { rejectButton } = await import('../../server/browser-depth.ts');
  for (const text of [
    'Accept',
    'Accept all',
    'Save preferences',
    'Continue',
    'Close',
    'Reject all and accept recommended',
  ])
    assert.equal(rejectButton.test(text), false);
  for (const text of ['Reject all', 'Reject optional cookies', 'Continue without accepting'])
    assert.equal(rejectButton.test(text), true);
});
