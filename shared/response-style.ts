import type { Message } from './types';
/** Presentation only: never discards persisted output or suppresses human questions. */
export function narrationVisible(message: Pick<Message, 'role' | 'status'>, style: unknown) {
  return style !== 'final' || message.role !== 'assistant' || message.status !== 'streaming';
}
export function workingSignal(style: unknown, status: string) {
  return style !== 'final' && status === 'working';
}
