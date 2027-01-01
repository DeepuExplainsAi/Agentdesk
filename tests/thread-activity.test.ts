import { it, expect } from 'vitest';
import { threadActivity, threadHasWork } from '../shared/thread-activity';
it('groups by this conversation only, prioritizes pending questions, and keeps stopped work out of Working', () => {
  const thread = { id: 'thread-a', agentId: 'a' };
  expect(threadActivity(thread, [], [])).toBe('ready');
  expect(threadActivity(thread, [{ conversationId: 'thread-a', status: 'running' }], [])).toBe(
    'working',
  );
  for (const status of ['queued', 'held'])
    expect(threadActivity(thread, [{ conversationId: 'thread-a', status }], [])).toBe('waiting');
  expect(threadActivity(thread, [{ conversationId: 'thread-b', status: 'running' }], [])).toBe(
    'ready',
  );
  expect(threadActivity(thread, [{ conversationId: 'thread-a', status: 'stopped' }], [])).toBe(
    'ready',
  );
  expect(
    threadActivity(
      thread,
      [{ conversationId: 'thread-a', status: 'running' }],
      [{ conversationId: 'thread-a', status: 'pending' }],
    ),
  ).toBe('needs-you');
  expect(threadActivity(thread, [], [{ conversationId: 'thread-b', status: 'pending' }])).toBe(
    'ready',
  );
});

it('prevents delete while this thread owns running, queued or held turns, even under a pending question', () => {
  const thread = { id: 'own' };
  for (const status of ['running', 'queued', 'held'])
    expect(threadHasWork(thread, [{ conversationId: 'own', status }])).toBe(true);
  for (const status of ['stopped', 'error', 'complete'])
    expect(threadHasWork(thread, [{ conversationId: 'own', status }])).toBe(false);
  expect(threadHasWork(thread, [{ conversationId: 'other', status: 'running' }])).toBe(false);
});
