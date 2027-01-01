import { it, expect } from 'vitest';
import { GUILD_BOT, historyPagesAllowed, keepHistoryMessage, splitReply, redirectAllowed } from '../server/guild-bot-limits';

// AUD-01-093-A: community guild bot limits. History fetches up to 3 pages within a 7-day lookback. Replies split inside a
// 2000-character ceiling with a 40-character buffer (chunks of at most 1960). Media CDN redirects stop after 3.
it('names the guild bot limits', () => {
  expect(GUILD_BOT).toEqual({
    historyPages: 3,
    lookbackMs: 7 * 24 * 3_600_000,
    replyCeiling: 2_000,
    replyBuffer: 40,
    maxRedirects: 3,
  });
});

it('fetches at most 3 history pages and keeps only messages inside the 7-day lookback', () => {
  expect(historyPagesAllowed(0)).toBe(true);
  expect(historyPagesAllowed(2)).toBe(true);
  expect(historyPagesAllowed(3)).toBe(false);
  const now = 100 * 24 * 3_600_000;
  expect(keepHistoryMessage(now - 7 * 24 * 3_600_000, now)).toBe(true);
  expect(keepHistoryMessage(now - 7 * 24 * 3_600_000 - 1, now)).toBe(false);
});

it('splits a long reply into chunks of at most 1960 characters, on whitespace when possible', () => {
  const words = Array.from({ length: 600 }, (_, i) => 'word' + i).join(' ');
  const parts = splitReply(words);
  expect(parts.length).toBeGreaterThan(1);
  for (const part of parts) expect(part.length).toBeLessThanOrEqual(1_960);
  expect(parts.join(' ')).toBe(words);
  expect(splitReply('short')).toEqual(['short']);
});

it('follows at most 3 media CDN redirects', () => {
  expect(redirectAllowed(2)).toBe(true);
  expect(redirectAllowed(3)).toBe(false);
});
