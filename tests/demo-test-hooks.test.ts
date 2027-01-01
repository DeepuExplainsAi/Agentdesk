import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// The offline demo provider runs as a child process. Its test hooks are honoured only when the
// server environment carries AGENTDESK_TEST_HOOKS=1, which childEnvironment() forwards only when set.
const provider = fileURLToPath(new URL('../server/demo-provider.mjs', import.meta.url));

function run(prompt: string, env: Record<string, string> = {}) {
  return new Promise<{ events: any[]; code: number | null }>((resolve, reject) => {
    const child = spawn(process.execPath, [provider], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH || '', AGENTDESK_DEMO_DELAY_MS: '10', ...env },
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.on('close', (code) =>
      resolve({ events: out.split('\n').filter(Boolean).map((l) => JSON.parse(l)), code }),
    );
    child.stdin.end(JSON.stringify({ prompt, name: 'Lead', title: 'Helper', model: 'demo' }) + '\n');
  });
}
const deltaChars = (events: any[]) =>
  events.filter((e) => e.type === 'delta').reduce((n, e) => n + e.text.length, 0);

it('ignores the fail marker when test hooks are off', async () => {
  const r = await run('[[demo-fail]] hello');
  expect(r.events.some((e) => e.type === 'error')).toBe(false);
  expect(r.events.at(-1)).toEqual({ type: 'complete' });
});

it('fails the turn on the fail marker when test hooks are on', async () => {
  const r = await run('[[demo-fail]] hello', { AGENTDESK_TEST_HOOKS: '1' });
  expect(r.events.some((e) => e.type === 'error')).toBe(true);
  expect(r.events.some((e) => e.type === 'complete')).toBe(false);
});

it('stops mid-answer after exactly N characters on the stop marker when test hooks are on', async () => {
  const r = await run('[[demo-stop-after:40]] hello there', { AGENTDESK_TEST_HOOKS: '1' });
  expect(deltaChars(r.events)).toBe(40);
  expect(r.events.some((e) => e.type === 'complete')).toBe(false);
  expect(r.code).not.toBe(0);
});

it('completes normally when the stop marker is present but test hooks are off', async () => {
  const r = await run('[[demo-stop-after:40]] hello there');
  expect(deltaChars(r.events)).toBeGreaterThan(40);
  expect(r.events.at(-1)).toEqual({ type: 'complete' });
});
