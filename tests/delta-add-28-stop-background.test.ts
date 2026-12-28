import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';

// 0.96.7 delta (DLT-ADD-28, Stop background work button). Vitest cannot import .tsx, so this reads source text.
// The button sits in the composer next to the stop control, wired to conversation.activity.stopbackground.
const KEY = 'm7c1e4a2b9f08';
const source = readFileSync(resolve('src/components/Conversation.tsx'), 'utf8');

it('the composer renders a Stop background work button wired to the stop-background action', () => {
  expect(source).toContain('class="stop-background-button"');
  expect(source).toContain("act('conversation.activity.stopbackground', { conversationId: cid() })");
  expect(source).toContain(`tr('${KEY}')`);
});

it('the label key exists with a non-empty value in every locale file', () => {
  const dir = resolve('src/locales');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBeGreaterThan(1);
  for (const f of files) {
    const data = JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
    expect(typeof data[KEY], f).toBe('string');
    expect(data[KEY].trim().length, f).toBeGreaterThan(0);
  }
});
