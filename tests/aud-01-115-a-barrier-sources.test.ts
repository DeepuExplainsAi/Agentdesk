import { it, expect } from 'vitest';
import { IDLE_RESTART_BARRIERS } from '../server/idle-restart';
import { collectOpenBarriers } from '../server/idle-barrier-sources';

// AUD-01-115-A: the barrier sources. Each of the 14 barriers is read from its own source. A barrier whose source
// is not supplied counts as open, so a restart never proceeds on missing data.
it('the 14 barriers are the ones the restart model names', () => {
  expect(IDLE_RESTART_BARRIERS).toHaveLength(14);
});

it('only barriers whose source reports busy are open', () => {
  const sources: Record<string, () => boolean> = {};
  for (const b of IDLE_RESTART_BARRIERS) sources[b] = () => false;
  sources['active-agent-turn'] = () => true;
  expect(collectOpenBarriers(sources)).toEqual(['active-agent-turn']);
});

it('a barrier with no source supplied is open', () => {
  const sources: Record<string, () => boolean> = {};
  for (const b of IDLE_RESTART_BARRIERS) if (b !== 'provider-cli-subprocess') sources[b] = () => false;
  expect(collectOpenBarriers(sources)).toEqual(['provider-cli-subprocess']);
});

it('all clear gives an empty list', () => {
  const sources: Record<string, () => boolean> = {};
  for (const b of IDLE_RESTART_BARRIERS) sources[b] = () => false;
  expect(collectOpenBarriers(sources)).toEqual([]);
});
