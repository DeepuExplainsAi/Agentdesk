import { it, expect } from 'vitest';
import { buildMenuBarModel } from '../server/menu-bar-model';

// AUD-00-037-A: the native menu bar model. Pure: the desktop shell turns it into Electron menu items.
// Four top-level menus in spec order. Hide, Hide Others and Unhide are macOS application items. Quit on macOS asks
// for a hold or an active-agent confirmation.
const ids = (platform: 'darwin' | 'win32' | 'linux', menu: string) =>
  buildMenuBarModel(platform)
    .find((m) => m.label === menu)!
    .items.map((i) => i.id);

it('has the Application, Edit, View and Window menus in order', () => {
  expect(buildMenuBarModel('linux').map((m) => m.label)).toEqual(['Application', 'Edit', 'View', 'Window']);
});

it('the Application menu has Stop All Agents, Check for Updates, Settings and Quit on every platform', () => {
  for (const p of ['darwin', 'win32', 'linux'] as const) {
    const app = ids(p, 'Application');
    expect(app).toEqual(expect.arrayContaining(['stop-all-agents', 'check-updates', 'settings', 'quit']));
  }
});

it('Hide, Hide Others and Unhide are macOS application items only', () => {
  expect(ids('darwin', 'Application')).toEqual(expect.arrayContaining(['hide', 'hide-others', 'unhide']));
  expect(ids('linux', 'Application')).not.toContain('hide');
});

it('Quit on macOS needs a hold or active-agent confirmation; other platforms quit directly', () => {
  const quitMac = buildMenuBarModel('darwin')[0].items.find((i) => i.id === 'quit');
  expect(quitMac).toMatchObject({ confirm: 'hold-or-active-agents' });
  const quitLinux = buildMenuBarModel('linux')[0].items.find((i) => i.id === 'quit');
  expect(quitLinux && 'confirm' in quitLinux ? quitLinux.confirm : undefined).toBeUndefined();
});

it('the Edit menu has the standard editing roles', () => {
  expect(ids('linux', 'Edit')).toEqual(['undo', 'redo', 'cut', 'copy', 'paste', 'paste-and-match-style', 'select-all']);
});

it('the View menu has Ask Screen, reload, developer tools, zoom and full screen', () => {
  expect(ids('linux', 'View')).toEqual(
    expect.arrayContaining(['ask-screen', 'reload', 'force-reload', 'toggle-devtools', 'actual-size', 'zoom-in', 'zoom-out', 'fullscreen']),
  );
});

it('a hidden Close Developer Tools accelerator exists and is not shown', () => {
  const hidden = buildMenuBarModel('linux')
    .find((m) => m.label === 'View')!
    .items.find((i) => i.id === 'close-devtools');
  expect(hidden).toMatchObject({ hidden: true });
});

it('the Window menu has Minimize and Close', () => {
  expect(ids('linux', 'Window')).toEqual(['minimize', 'close']);
});
