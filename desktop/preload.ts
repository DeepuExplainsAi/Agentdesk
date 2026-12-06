import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld(
  'agentdeskDesktop',
  Object.freeze({
    update: (action: 'status' | 'check' | 'stage' | 'install' | 'rollback') =>
      ipcRenderer.invoke('desktop:update', action),
    autoStart: (value?: boolean) => ipcRenderer.invoke('desktop:autostart', value),
    notify: (title: string, body: string) => ipcRenderer.invoke('desktop:notify', title, body),
  }),
);
