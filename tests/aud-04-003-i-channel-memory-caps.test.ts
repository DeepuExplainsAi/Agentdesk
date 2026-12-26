import { it, expect } from 'vitest';
import { CHANNEL_MEMORY_CAP, CHANNEL_MEMORY_TEXT_LIMIT, assertChannelMemoryText, assertChannelMemoryCapacity } from '../server/channel-memory-caps';

// Spec file 02 channel memory and file 04 section 14: up to 32 memories per channel;
// each channel memory entry up to 500 characters. A new entry past the cap is refused, not evicted.
// Pure slice: the channel memory write path is not built yet (no channel memory command exists).

const store = (rows: { channelId: string }[]) => ({ all: <T>(name: string): T[] => (name === 'channelMemories' ? (rows as unknown as T[]) : []) });

it('sets the channel memory cap at 32 entries and the text limit at 500 characters', () => {
  expect(CHANNEL_MEMORY_CAP).toBe(32);
  expect(CHANNEL_MEMORY_TEXT_LIMIT).toBe(500);
});

it('accepts 500 characters and refuses 501', () => {
  expect(() => assertChannelMemoryText('a'.repeat(500))).not.toThrow();
  expect(() => assertChannelMemoryText('a'.repeat(501))).toThrow('500');
});

it('refuses empty channel memory text', () => {
  expect(() => assertChannelMemoryText('')).toThrow();
});

it('allows the 32nd entry and refuses the 33rd for the same channel', () => {
  const rows = Array.from({ length: 31 }, () => ({ channelId: 'c1' }));
  expect(() => assertChannelMemoryCapacity(store(rows), 'c1')).not.toThrow();
  rows.push({ channelId: 'c1' });
  expect(() => assertChannelMemoryCapacity(store(rows), 'c1')).toThrow('32');
});

it('counts entries per channel, so another channel is unaffected', () => {
  const rows = Array.from({ length: 32 }, () => ({ channelId: 'c1' }));
  expect(() => assertChannelMemoryCapacity(store(rows), 'c2')).not.toThrow();
});
