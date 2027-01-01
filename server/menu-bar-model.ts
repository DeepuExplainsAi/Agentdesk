// Spec file 00 row (AUD-00-037-A): the native menu bar model. Pure; the desktop shell turns it into Electron items.
// Four top-level menus. Hide, Hide Others and Unhide exist on macOS only. Quit on macOS asks for a hold or an
// active-agent confirmation. The hidden Close Developer Tools accelerator (Escape) is this build's choice.
export type MenuPlatform = 'darwin' | 'win32' | 'linux';

export type MenuItem = {
  id: string;
  label?: string;
  role?: string;
  accelerator?: string;
  hidden?: boolean;
  confirm?: 'hold-or-active-agents';
};
export type Menu = { label: string; items: MenuItem[] };

export function buildMenuBarModel(platform: MenuPlatform): Menu[] {
  const mac = platform === 'darwin';
  const application: MenuItem[] = [
    { id: 'stop-all-agents', label: 'Stop All Agents' },
    { id: 'check-updates', label: 'Check for Updates' },
    { id: 'settings', label: 'Settings', accelerator: 'CmdOrCtrl+,' },
    ...(mac
      ? [
          { id: 'hide', label: 'Hide', role: 'hide' },
          { id: 'hide-others', label: 'Hide Others', role: 'hideOthers' },
          { id: 'unhide', label: 'Unhide', role: 'unhide' },
        ]
      : []),
    mac
      ? { id: 'quit', label: 'Quit', role: 'quit', accelerator: 'Cmd+Q', confirm: 'hold-or-active-agents' }
      : { id: 'quit', label: 'Quit', role: 'quit', accelerator: 'Ctrl+Q' },
  ];
  const edit: MenuItem[] = [
    { id: 'undo', role: 'undo' },
    { id: 'redo', role: 'redo' },
    { id: 'cut', role: 'cut' },
    { id: 'copy', role: 'copy' },
    { id: 'paste', role: 'paste' },
    { id: 'paste-and-match-style', role: 'pasteAndMatchStyle' },
    { id: 'select-all', role: 'selectAll' },
  ];
  const view: MenuItem[] = [
    { id: 'ask-screen', label: 'Ask Screen' },
    { id: 'reload', role: 'reload' },
    { id: 'force-reload', role: 'forceReload' },
    { id: 'toggle-devtools', role: 'toggleDevTools' },
    { id: 'close-devtools', label: 'Close Developer Tools', accelerator: 'Escape', hidden: true },
    { id: 'actual-size', role: 'resetZoom' },
    { id: 'zoom-in', role: 'zoomIn' },
    { id: 'zoom-out', role: 'zoomOut' },
    { id: 'fullscreen', role: 'togglefullscreen' },
  ];
  const windowMenu: MenuItem[] = [
    { id: 'minimize', role: 'minimize' },
    { id: 'close', role: 'close' },
  ];
  return [
    { label: 'Application', items: application },
    { label: 'Edit', items: edit },
    { label: 'View', items: view },
    { label: 'Window', items: windowMenu },
  ];
}
