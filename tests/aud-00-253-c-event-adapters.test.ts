import { it, expect } from 'vitest';
import { repositoryEvent, emailEvent, chatEvent } from '../shared/workflow-event-adapters';

// Spec file 00, row 253: payload adapters turn a repository push, a parsed email and a chat message into
// the IncomingEvent shape that the trigger matcher reads. Live watchers are not part of this test.
it('maps a repository push payload to a repository event with the branch name', () => {
  const event = repositoryEvent({
    ref: 'refs/heads/main',
    after: 'abc123',
    repository: { full_name: 'acme/app' },
  });
  expect(event).toEqual({ id: 'repo-abc123', kind: 'repository', repository: 'acme/app', branch: 'main' });
});

it('refuses a repository payload that is not a branch push', () => {
  expect(() => repositoryEvent({ ref: 'refs/tags/v1', after: 'x', repository: { full_name: 'a/b' } })).toThrow(/branch/i);
  expect(() => repositoryEvent({ ref: 'refs/heads/main', repository: { full_name: 'a/b' } })).toThrow(/after/i);
});

it('maps a parsed email to an email event with the sender address in lower case', () => {
  const event = emailEvent({ messageId: '<m1@mail.example>', from: 'Boss <Boss@Example.com>' });
  expect(event).toEqual({ id: '<m1@mail.example>', kind: 'email', sender: 'boss@example.com' });
  expect(() => emailEvent({ messageId: '', from: 'a@b.c' })).toThrow(/message/i);
});

it('maps a chat message to a chat event with channel and sender', () => {
  expect(chatEvent({ id: 'msg-9', channel: 'ops', user: 'boss@example.com' })).toEqual({
    id: 'msg-9',
    kind: 'chat',
    channel: 'ops',
    sender: 'boss@example.com',
  });
  expect(() => chatEvent({ id: 'msg-9', channel: '', user: 'x' })).toThrow(/channel/i);
});
