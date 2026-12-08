import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { SurfaceFeed, readSurface, surfacePreferences } from '../shared/surfaces';
import type { Snapshot } from '../shared/types';
it('projects questions, new messages and transition-only completions through one feed, with expiry and style gating', () => {
  const state = {
    agents: [{ id: 'a', status: 'working', unread: true }],
    deliveries: [{ id: 'd', agentId: 'a', status: 'running' }],
    questions: [{ agentId: 'a', status: 'pending' }],
    settings: { responseStyle: 'live' },
  } as unknown as Snapshot;
  const feed = new SurfaceFeed();
  expect(feed.update(state, 100).map((e) => e.kind)).toEqual(['question', 'message', 'working']);
  state.deliveries[0].status = 'complete';
  state.agents[0].status = 'idle';
  expect(feed.update(state, 200).map((e) => e.kind)).toEqual(['question', 'message', 'finished']);
  expect(feed.update(state, 30201).map((e) => e.kind)).toEqual(['question', 'message']);
  const reopened = new SurfaceFeed();
  expect(reopened.update(state, 40000).some((e) => e.kind === 'finished')).toBe(false);
  state.agents[0].status = 'working';
  state.settings.responseStyle = 'final';
  expect(feed.update(state, 40001).some((e) => e.kind === 'working')).toBe(false);
  expect(feed.update(state, 40001).some((e) => e.kind === 'question')).toBe(true);
});
it('validates sliders and retains safe defaults without accepting malformed preferences', () => {
  expect(readSurface(undefined).size).toBe(30);
  expect(surfacePreferences.safeParse({ size: 500 }).success).toBe(false);
  expect(surfacePreferences.safeParse({ opacity: 0 }).success).toBe(false);
  expect(readSurface({ excluded: ['one'], autoHide: true })).toMatchObject({
    excluded: ['one'],
    autoHide: true,
    edgeStrip: true,
  });
});

it('keeps the traveling question wash compositor-only instead of repainting viewport borders', () => {
  const css = postcss.parse(readFileSync('src/layout-fixes.css', 'utf8'));
  const properties: string[] = [];
  css.walkAtRules('keyframes', (rule) => {
    if (rule.params === 'surface-signal')
      rule.walkDecls((d) => {
        properties.push(d.prop);
      });
  });
  expect(new Set(properties)).toEqual(new Set(['transform', 'opacity']));
  expect(css.toString()).toContain('.surface-question::after');
  expect(css.toString()).toContain('prefers-reduced-motion');
});
