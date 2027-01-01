// Spec file 02 (channel memory) and file 04 section 14: up to 32 memories per channel, each up to 500 characters.
// A new entry past the cap is refused, not evicted.
import { PublicError } from './public-error';

export const CHANNEL_MEMORY_CAP = 32;
export const CHANNEL_MEMORY_TEXT_LIMIT = 500;

export function assertChannelMemoryText(text: string): void {
  if (text.length === 0) throw new PublicError('Channel memory text is required');
  if (text.length > CHANNEL_MEMORY_TEXT_LIMIT)
    throw new PublicError(`Channel memory text is limited to ${CHANNEL_MEMORY_TEXT_LIMIT} characters`);
}

export function assertChannelMemoryCapacity(store: { all<T>(name: string): T[] }, channelId: string): void {
  const count = store.all<{ channelId: string }>('channelMemories').filter((m) => m.channelId === channelId).length;
  if (count >= CHANNEL_MEMORY_CAP)
    throw new PublicError(`Channel memory limit of ${CHANNEL_MEMORY_CAP} per channel reached; delete one before adding another`);
}
