import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adapters, adapterArgs, adapterPrompt } from '../shared/adapters';
import { runJsonLines, registerRunner } from '../server/runner';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders, openAIStream } from '../server/providers';
import { executeAgentTool } from '../server/agent-tools';
const until = async (predicate: () => boolean) => {
  const end = Date.now() + 5000;
  while (!predicate() && Date.now() < end) await new Promise((r) => setTimeout(r, 5));
  expect(predicate()).toBe(true);
};

it('all native mappings preserve literal context/model argv, refuse unsupported resume/model flags, and structured formats run actual children', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-native-map-'));
  try {
    const context = adapterPrompt({
      prompt: 'literal $(not-a-shell)',
      instructions: 'fixture instructions',
      memory: 'fixture memory',
      history: [{ role: 'user', content: 'previous question' }],
      steering: 'narrow scope',
    });
    for (const a of adapters.filter((a) => a.format !== 'acp')) {
      const argv = adapterArgs(
        a,
        context,
        a.resume.length ? 'real-session' : undefined,
        'fixture-model',
        ['--reviewed-fixture-model', '{model}'],
      );
      expect(argv).toContain(context);
      expect(argv).toContain('fixture-model');
      expect(context).toContain('fixture instructions');
      expect(context).toContain('previous question');
      expect(context).toContain('fixture memory');
      if (!a.resume.length) expect(() => adapterArgs(a, context, 'unsupported')).toThrow('resume');
      if (!['claude', 'codex', 'opencode', 'gemini'].includes(a.id))
        expect(() => adapterArgs(a, context, undefined, 'unknown-model')).toThrow(
          'reviewed modelArgs',
        );
      const script = join(dir, a.id + '.cjs');
      const output =
        a.format === 'text'
          ? 'console.log(JSON.stringify(process.argv.slice(2)))'
          : a.format === 'codex'
            ? "console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:JSON.stringify(process.argv.slice(2))}}))"
            : a.format === 'opencode'
              ? "console.log(JSON.stringify({type:'text',part:{text:JSON.stringify(process.argv.slice(2))}}))"
              : "console.log(JSON.stringify({type:'assistant',message:{content:[{type:'text',text:JSON.stringify(process.argv.slice(2))}]}}))";
      writeFileSync(script, output + ";console.log(JSON.stringify({type:'result'}));");
      const events: any[] = [];
      await runJsonLines(
        {
          id: a.id,
          name: a.name,
          adapterId: a.id,
          command: process.execPath,
          args: [script],
          modelArgs: ['--reviewed-fixture-model', '{model}'],
          models: ['fixture-model'],
          enabled: true,
          versionArgs: [],
          modelsArgs: [],
        },
        {
          prompt: 'literal $(not-a-shell)',
          instructions: 'fixture instructions',
          model: 'fixture-model',
        },
        (e) => events.push(e),
        new AbortController().signal,
      );
      const text = events
        .filter((e) => e.type === 'delta')
        .map((e) => e.text)
        .join('');
      expect(text, a.id).toContain('literal $(not-a-shell)');
      expect(text, a.id).toContain('fixture-model');
      expect(text, a.id).toContain('fixture instructions');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a real opt-in JSONL child acknowledges a live steer before delivery completion; unsupported native turns queue instead', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-live-steer-')),
    core = new Core(new Store(dir)),
    secrets = new Secrets(core.store),
    runtime = new Runtime(core);
  registerRunner(core, secrets, runtime);
  try {
    const script = join(dir, 'steer.cjs');
    writeFileSync(
      script,
      `const rl=require('readline').createInterface({input:process.stdin});const send=e=>console.log(JSON.stringify(e));rl.on('line',l=>{const e=JSON.parse(l);if(e.type==='steer'){send({type:'steer-ack',id:e.id,accepted:true});send({type:'delta',text:'steered '+e.text});send({type:'finish'});setTimeout(()=>process.exit(0),25);}else{send({type:'delta',text:'ready'});setTimeout(()=>process.exit(5),8000).unref();}});`,
    );
    const provider = await core.execute('runner.save', {
      name: 'Live fixture',
      command: process.execPath,
      args: [script],
      models: ['fixture'],
      liveSteer: true,
    });
    const agent = await core.execute('agent.create', {
      name: 'Live',
      provider: provider.id,
      model: 'fixture',
      busyMode: 'steer',
    });
    const first = await core.execute('message.send', {
      agentId: agent.id,
      text: 'start',
      clientMessageId: 'native-live-first',
    });
    await until(() =>
      core.snapshot().messages.some((m) => m.role === 'assistant' && m.text.includes('ready')),
    );
    const second = await core.execute('message.send', {
      agentId: agent.id,
      text: 'new direction',
      clientMessageId: 'native-live-steer',
    });
    await until(() => core.getDelivery(second.id).status === 'complete');
    expect(core.getDelivery(second.id).steeredInto).toBe(first.id);
    await until(() => core.getDelivery(first.id).status === 'complete');
    expect(core.snapshot().messages.some((m) => m.text.includes('steered new direction'))).toBe(
      true,
    );
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('provider tool rounds scope identity, list/delegate before answering, persist teammate work, and keep side calls tool-less', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-tools-')),
    core = new Core(new Store(dir)),
    secrets = new Secrets(core.store),
    runtime = new Runtime(core);
  runtime.close();
  const requests: any[] = [];
  let target = '';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: unknown, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      requests.push(body);
      const index = requests.length;
      const message =
        index === 1
          ? {
              content: null,
              tool_calls: [
                {
                  id: 'list-1',
                  type: 'function',
                  function: { name: 'teammates', arguments: '{}' },
                },
              ],
            }
          : index === 2
            ? {
                content: null,
                tool_calls: [
                  {
                    id: 'delegate-1',
                    type: 'function',
                    function: {
                      name: 'delegate',
                      arguments: JSON.stringify({ toId: target, text: 'original fixture task' }),
                    },
                  },
                ],
              }
            : { content: 'Task delegated; awaiting the actual update.' };
      return Response.json({ choices: [{ message }] });
    }),
  );
  try {
    registerProviders(core, secrets, runtime, {
      openRouterKey: 'fixture-only-not-live',
      openRouterModel: 'fixture',
    });
    const a = await core.execute('agent.create', {
      name: 'Source',
      provider: 'openrouter-env',
      model: 'fixture',
    });
    const b = await core.execute('agent.create', { name: 'Specialist' });
    target = b.id;
    const d = await core.execute('message.send', {
      agentId: a.id,
      text: 'Outside scope; find the specialist',
      clientMessageId: 'tool-turn',
    });
    core.delivery({ ...d, status: 'running' });
    let text = '';
    await runtime.external!(a, d, (chunk) => (text += chunk), new AbortController().signal);
    expect(requests).toHaveLength(3);
    expect(requests[0].tools.some((t: any) => t.function.name === 'delegate')).toBe(true);
    expect(requests[1].messages.at(-1).content).toContain(b.id);
    expect(
      core
        .snapshot()
        .deliveries.some(
          (row) => row.agentId === b.id && row.sender === a.id && row.status === 'queued',
        ),
    ).toBe(true);
    expect(core.store.all<any>('agentToolEvents').map((e) => e.name)).toEqual([
      'teammates',
      'delegate',
    ]);
    expect(text).toContain('awaiting');
    await openAIStream(
      core,
      secrets,
      a,
      { ...d, id: 'side-call', conversationId: 'side-conversation' },
      () => {},
      new AbortController().signal,
      'fixture',
    );
    expect(requests.at(-1).tools).toBeUndefined();
    const delegated = core.snapshot().deliveries.find((row) => row.sender === a.id)!;
    core.delivery({ ...delegated, status: 'running' });
    await expect(
      executeAgentTool(core, b, delegated, 'delegate', { toId: a.id, text: 'ack loop' }, 'loop'),
    ).rejects.toThrow('loops');
    await expect(
      executeAgentTool(
        core,
        a,
        d,
        'delegate',
        { fromId: b.id, toId: b.id, text: 'spoof' },
        'spoof',
      ),
    ).rejects.toThrow();
  } finally {
    vi.unstubAllGlobals();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('caps delegation at four assignments per persisted turn without enqueueing an extra task', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-assignment-cap-'));
  const core = new Core(new Store(dir));
  try {
    const source = await core.execute('agent.create', { name: 'Source' });
    const target = await core.execute('agent.create', { name: 'Target' });
    const delivery = await core.execute('message.send', {
      agentId: source.id,
      text: 'bounded work',
      clientMessageId: 'cap-source',
    });
    core.delivery({ ...delivery, status: 'running' });
    for (let index = 0; index < 4; index++)
      await executeAgentTool(
        core,
        source,
        delivery,
        'delegate',
        { toId: target.id, text: 'Task ' + index },
        'cap-' + index,
      );
    const before = core.snapshot().deliveries.length;
    await expect(
      executeAgentTool(
        core,
        source,
        delivery,
        'delegate',
        { toId: target.id, text: 'Excess task' },
        'cap-4',
      ),
    ).rejects.toThrow('Per-turn assignment cap');
    expect(core.snapshot().deliveries).toHaveLength(before);
    expect(core.store.all('agentToolEvents')).toHaveLength(4);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
