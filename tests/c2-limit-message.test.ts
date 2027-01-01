import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { providerFailure, providerHttpMessage } from '../server/providers';

// A quota or rate-limit refusal: one plain sentence with the provider's name and the next step.
// No status code, no provider body text, no stack.
const RAW = /HTTP|sk-|stack|\bat \/|\{|"error"/;

it('a 429 names the provider, says rate limit, and gives the next step', () => {
  const err = providerFailure(429, '', 'Acme');
  expect(err.reason).toBe('rate_limited');
  expect(err.message).toContain('Acme');
  expect(err.message).toMatch(/rate limit/i);
  expect(err.message).toMatch(/try again/i);
  expect(err.message).not.toMatch(RAW);
});

it('a limit-exceeded body is a usage limit, with the plan as the next step, and echoes nothing', () => {
  const body = JSON.stringify({
    error: { code: 'insufficient_quota', message: 'You exceeded your current quota sk-live-ZZ' },
  });
  const err = providerFailure(403, body, 'Acme');
  expect(err.reason).toBe('rate_limited');
  expect(err.limit).toBe('usage');
  expect(err.message).toContain('Acme');
  expect(err.message).toMatch(/usage limit/i);
  expect(err.message).toMatch(/plan/i);
  expect(err.message).not.toMatch(/refused this key/i);
  expect(err.message).not.toContain('sk-live');
  expect(err.message).not.toMatch(RAW);
});

it('a rate_limit_exceeded body is a rate limit, not a usage limit', () => {
  const err = providerFailure(429, JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), 'Acme');
  expect(err.limit).toBe('rate');
  expect(err.message).toMatch(/rate limit/i);
});

it('without a name the message still reads as one sentence', () => {
  expect(providerHttpMessage(429)).toMatch(/^The provider rate limit reached\./);
});

it('the four authored locales carry the four limit messages with the provider placeholder', () => {
  const keys = ['limitRateBubble', 'limitUsageBubble', 'limitRateNotice', 'limitUsageNotice'];
  for (const lang of ['en', 'de', 'es', 'hi']) {
    const row = JSON.parse(readFileSync(`src/locales/${lang}.json`, 'utf8'));
    for (const key of keys) {
      expect(row[key], `${lang}:${key}`).toBeTypeOf('string');
      expect(row[key], `${lang}:${key}`).toContain('{provider}');
    }
  }
  const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
  for (const lang of ['de', 'es', 'hi']) {
    const row = JSON.parse(readFileSync(`src/locales/${lang}.json`, 'utf8'));
    expect(row.limitUsageBubble).not.toBe(en.limitUsageBubble);
  }
});
