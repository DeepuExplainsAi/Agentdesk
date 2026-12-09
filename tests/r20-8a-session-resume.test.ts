import { it, expect } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runJsonLines } from '../server/runner';

// A fake ACP provider. session/load answers "session not loaded" for the first `failures` calls
// (counted in a file, so each load is visible to the test), then succeeds. Every load is logged.
function fakeProvider(dir: string, failures: number) {
  const script = join(dir, 'acp-session.cjs');
  const counter = join(dir, 'loads.count');
  const log = join(dir, 'loads.log');
  writeFileSync(
    script,
    `
const fs=require('fs');
const rl=require('readline').createInterface({input:process.stdin});
const out=(o)=>console.log(JSON.stringify(Object.assign({jsonrpc:'2.0'},o)));
rl.on('line',(l)=>{
  const e=JSON.parse(l);
  if(e.method==='initialize') return out({id:e.id,result:{protocolVersion:1}});
  if(e.method==='session/load'){
    const n=(fs.existsSync(${JSON.stringify(counter)})?Number(fs.readFileSync(${JSON.stringify(counter)},'utf8')):0)+1;
    fs.writeFileSync(${JSON.stringify(counter)},String(n));
    fs.appendFileSync(${JSON.stringify(log)},'load '+n+'\\n');
    if(n<=${failures}) return out({id:e.id,error:{code:-32002,message:'Session not loaded'}});
    return out({id:e.id,result:{sessionId:e.params.sessionId}});
  }
  if(e.method==='session/prompt'){
    out({method:'session/update',params:{update:{sessionUpdate:'agent_message_chunk',content:{type:'text',text:'OK'}}}});
    return out({id:e.id,result:{stopReason:'end_turn'}});
  }
});
`,
  );
  return { script, log, counter };
}

const def = (script: string) => ({
  id: 'acp',
  adapterId: 'acp',
  name: 'fixture',
  command: process.execPath,
  args: [script],
  enabled: true,
  models: ['default'],
  versionArgs: [],
  modelsArgs: [],
});

// POSIX only: the one-shot runner path starts the provider through /bin/sh (the anchor).
it.skipIf(process.platform === 'win32')(
  'a session-not-loaded answer resumes the same session once and the turn finishes with no error',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ad-r20-8a-'));
    try {
      const fake = fakeProvider(dir, 1);
      const events: any[] = [];
      await runJsonLines(
        def(fake.script) as any,
        { prompt: 'hello', sessionId: 'saved-session' } as any,
        (e) => events.push(e),
        new AbortController().signal,
      );
      expect(readFileSync(fake.log, 'utf8').trim().split('\n')).toEqual(['load 1', 'load 2']);
      expect(events.map((e) => e.type)).toEqual(['session', 'delta', 'finish']);
      expect(events.some((e) => e.type === 'error')).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);

it.skipIf(process.platform === 'win32')(
  'when the resume also fails the turn ends with one honest error, after exactly one resume',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ad-r20-8a-fail-'));
    try {
      const fake = fakeProvider(dir, 5);
      let message = '';
      try {
        await runJsonLines(
          def(fake.script) as any,
          { prompt: 'hello', sessionId: 'saved-session' } as any,
          () => {},
          new AbortController().signal,
        );
      } catch (error) {
        message = (error as Error).message;
      }
      expect(readFileSync(fake.log, 'utf8').trim().split('\n')).toEqual(['load 1', 'load 2']);
      expect(message).toMatch(/saved session could not be reopened/i);
      expect(message).not.toMatch(/Session not loaded/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
void existsSync;
