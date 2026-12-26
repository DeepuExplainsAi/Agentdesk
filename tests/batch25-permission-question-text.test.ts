import { it, expect } from 'vitest';
import { permissionQuestionText } from '../server/agent-tools';

// The durable permission question keeps only a short action name and target. The full action can
// carry a credential-bearing URL or typed browser input, which must never reach the question store.
it('a browser_open question names the host only, without credentials, path, or query', () => {
  const text = permissionQuestionText('Ana', 'browser_open', {
    url: 'https://deploy:sk-LIVE-998877@intranet.example.com:8443/cb?token=abc123#frag',
  });
  expect(text).toBe('Ana wants to run browser_open: intranet.example.com:8443');
  for (const secret of ['sk-LIVE', 'deploy', 'abc123', '/cb', 'frag']) expect(text).not.toContain(secret);
});

it('a browser_act question keeps the action and ref, never the typed text', () => {
  const text = permissionQuestionText('Ana', 'browser_act', {
    kind: 'type',
    ref: 'e12',
    text: 'my-bank-password-123',
  });
  expect(text).toBe('Ana wants to run browser_act: type e12');
  expect(text).not.toContain('my-bank-password');
});

it('a schedule question keeps the schedule name only', () => {
  const text = permissionQuestionText('Ana', 'schedule_task', {
    name: 'Standup',
    prompt: 'send token sk-LEAK-1',
    cron: '0 9 * * *',
    timezone: 'Asia/Kolkata',
  });
  expect(text).toBe('Ana wants to run schedule_task: schedule "Standup"');
  expect(text).not.toContain('sk-LEAK');
});

it('a non-web URL does not appear in the question', () => {
  const text = permissionQuestionText('Ana', 'browser_open', { url: 'javascript:alert(1)' });
  expect(text).toBe('Ana wants to run browser_open: a web address');
});
