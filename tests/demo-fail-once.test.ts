import { it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// [[demo-fail-once]] fails the first attempt of a turn and lets the retry succeed. It is a test hook:
// honoured only when the server runs with AGENTDESK_TEST_HOOKS=1, like [[demo-fail]].
const provider = fileURLToPath(new URL('../server/demo-provider.mjs', import.meta.url));

function run(prompt: string, context: Record<string, unknown>, env: Record<string, string> = {}) {
  return new Promise<{ events: any[]; code: number | null }>((resolve, reject) => {
    const child = spawn(process.execPath, [provider], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH || '', AGENTDESK_DEMO_DELAY_MS: '1', ...env },
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.on('close', (code) =>
      resolve({
        events: out
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l)),
        code,
      }),
    );
    child.stdin.end(
      JSON.stringify({ prompt, name: 'Lead', title: 'Helper', model: 'demo', context }) + '\n',
    );
  });
}

it('fails the first attempt on the fail-once marker when test hooks are on', async () => {
  const r = await run('[[demo-fail-once]] hello', {}, { AGENTDESK_TEST_HOOKS: '1' });
  expect(r.events.some((e) => e.type === 'error')).toBe(true);
  expect(r.events.some((e) => e.type === 'complete')).toBe(false);
});

it('completes the retry of the same turn on the fail-once marker', async () => {
  const r = await run('[[demo-fail-once]] hello', { retry: true }, { AGENTDESK_TEST_HOOKS: '1' });
  expect(r.events.some((e) => e.type === 'error')).toBe(false);
  expect(r.events.at(-1)).toEqual({ type: 'complete' });
});

it('ignores the fail-once marker when test hooks are off', async () => {
  const r = await run('[[demo-fail-once]] hello', {});
  expect(r.events.some((e) => e.type === 'error')).toBe(false);
  expect(r.events.at(-1)).toEqual({ type: 'complete' });
});
