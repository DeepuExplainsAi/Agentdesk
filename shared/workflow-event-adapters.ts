// Spec file 00, row 253: payload adapters for email, chat and repository events. Pure: no network.
import type { IncomingEvent } from './workflow-event';

export function repositoryEvent(payload: any): IncomingEvent {
  const ref = String(payload?.ref ?? '');
  if (!ref.startsWith('refs/heads/')) throw new Error('Repository event is not a branch push');
  const after = String(payload?.after ?? '');
  if (!after) throw new Error('Repository event has no after commit');
  const repository = String(payload?.repository?.full_name ?? '');
  if (!repository) throw new Error('Repository event has no repository name');
  return {
    id: 'repo-' + after,
    kind: 'repository',
    repository,
    branch: ref.slice('refs/heads/'.length),
  };
}

export function emailEvent(message: { messageId: string; from: string }): IncomingEvent {
  const id = String(message?.messageId ?? '');
  if (!id) throw new Error('Email message has no message id');
  const from = String(message?.from ?? '');
  const bracket = from.match(/<([^>]+)>/);
  const address = (bracket ? bracket[1] : from).trim().toLowerCase();
  return { id, kind: 'email', sender: address };
}

export function chatEvent(message: { id: string; channel: string; user: string }): IncomingEvent {
  const id = String(message?.id ?? '');
  if (!id) throw new Error('Chat message has no id');
  const channel = String(message?.channel ?? '');
  if (!channel) throw new Error('Chat message has no channel');
  return { id, kind: 'chat', channel, sender: String(message?.user ?? '') };
}
