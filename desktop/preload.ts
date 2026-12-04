import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld(
  'agentdeskDesktop',
  Object.freeze({
    autoStart: (value?: boolean) => ipcRenderer.invoke('desktop:autostart', value),
    notify: (title: string, body: string) => ipcRenderer.invoke('desktop:notify', title, body),
  }),
);
