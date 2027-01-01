import { it, expect } from 'vitest';
import { buildTrayModel } from '../server/tray-menu-model';

// AUD-00-038-A: the tray badge, tooltip and menu model. Pure: the desktop shell turns this into native menu items.
// Up to 10 computer-use agents get an individual Stop item; more go under "More Agents". Remote control outranks active.
const base = { remoteUsers: [] as string[], computerUseAgents: [] as string[], activeTurns: 0 };

it('badge is remote when a remote-control user is connected, active when a turn runs, else idle', () => {
  expect(buildTrayModel({ ...base, remoteUsers: ['ana'], activeTurns: 2 }).badge).toBe('remote');
  expect(buildTrayModel({ ...base, activeTurns: 1 }).badge).toBe('active');
  expect(buildTrayModel(base).badge).toBe('idle');
});

it('the tooltip names the badge state', () => {
  expect(buildTrayModel({ ...base, remoteUsers: ['ana'] }).tooltip).toContain('Remote control');
  expect(buildTrayModel({ ...base, activeTurns: 1 }).tooltip).toContain('Active');
  expect(buildTrayModel(base).tooltip).toContain('Idle');
});

it('up to 10 computer-use agents each get a Stop item, with Stop All Computer Use', () => {
  const agents = Array.from({ length: 10 }, (_, i) => 'agent' + i);
  const model = buildTrayModel({ ...base, computerUseAgents: agents });
  const stops = model.items.filter((i) => i.kind === 'stop-agent');
  expect(stops).toHaveLength(10);
  expect(model.items.some((i) => i.kind === 'more-agents')).toBe(false);
  expect(model.items.some((i) => i.kind === 'stop-all-computer-use')).toBe(true);
});

it('an 11th computer-use agent moves under a More Agents submenu', () => {
  const agents = Array.from({ length: 11 }, (_, i) => 'agent' + i);
  const model = buildTrayModel({ ...base, computerUseAgents: agents });
  expect(model.items.filter((i) => i.kind === 'stop-agent')).toHaveLength(10);
  const more = model.items.find((i) => i.kind === 'more-agents');
  expect(more && more.kind === 'more-agents' ? more.children.map((c) => c.agentId) : []).toEqual(['agent10']);
});

it('the fixed items come in the spec order, ending with Quit', () => {
  const labels = buildTrayModel(base).items.filter((i) => i.kind === 'fixed').map((i) => i.id);
  expect(labels).toEqual(['toggle-main', 'ask-screen', 'settings', 'check-updates', 'quit']);
  expect(buildTrayModel(base).items.at(-1)).toMatchObject({ kind: 'fixed', id: 'quit' });
});

it('remote control users are listed with Stop All Remote Control only when someone is connected', () => {
  const none = buildTrayModel(base).items.some((i) => i.kind === 'stop-all-remote');
  expect(none).toBe(false);
  const model = buildTrayModel({ ...base, remoteUsers: ['ana', 'ben'] });
  expect(model.items.filter((i) => i.kind === 'remote-user').map((i) => (i.kind === 'remote-user' ? i.name : ''))).toEqual(['ana', 'ben']);
  expect(model.items.some((i) => i.kind === 'stop-all-remote')).toBe(true);
});
