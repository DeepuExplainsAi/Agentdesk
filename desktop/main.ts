import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  nativeImage,
  utilityProcess,
  safeStorage,
  ipcMain,
  Notification,
} from 'electron';
import { join } from 'node:path';
import { desktopKey, allowedNavigation, linuxAutoStart } from './security';
let window: BrowserWindow | undefined,
  tray: Tray | undefined,
  child: ReturnType<typeof utilityProcess.fork> | undefined,
  base = '';
let quitting = false;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    window?.show();
    window?.focus();
  });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => {
    quitting = true;
    child?.kill();
  });
  void app
    .whenReady()
    .then(async () => {
      process.chdir(app.getAppPath());
      const root = join(app.getPath('userData'), 'data');
      const key = desktopKey(root, {
        available: () =>
          safeStorage.isEncryptionAvailable() &&
          (process.platform !== 'linux' ||
            safeStorage.getSelectedStorageBackend() !== 'basic_text'),
        encrypt: (s) => safeStorage.encryptString(s),
        decrypt: (b) => safeStorage.decryptString(b),
      });
      const env = {
        ...process.env,
        AGENTDESK_ENV_FILE: 'none',
        AGENTDESK_DATA_DIR: root,
        AGENTDESK_BIND_HOST: '127.0.0.1',
        PORT: '0',
      };
      delete (env as any).ELECTRON_RUN_AS_NODE;
      delete (env as any).AGENTDESK_PUBLIC_ORIGIN;
      child = utilityProcess.fork(join(app.getAppPath(), 'desktop-runtime/worker.mjs'), [], {
        env,
        stdio: 'pipe',
      });
      const port = await new Promise<number>((resolve, reject) => {
        let pending = '';
        const timer = setTimeout(() => reject(Error('Local service startup timed out')), 30000);
        child!.stdout?.on('data', (chunk) => {
          pending += String(chunk);
          let n;
          while ((n = pending.indexOf('\n')) >= 0) {
            const line = pending.slice(0, n);
            pending = pending.slice(n + 1);
            try {
              const event = JSON.parse(line);
              if (event.event === 'ready' && Number.isInteger(event.port) && event.port > 0) {
                clearTimeout(timer);
                resolve(event.port);
              }
            } catch {}
          }
        });
        child!.once('exit', () => {
          clearTimeout(timer);
          reject(Error('Local service exited'));
          if (!quitting) app.quit();
        });
        child!.once('spawn', () => child!.postMessage({ key }));
      });
      base = `http://127.0.0.1:${port}`;
      if (process.argv.includes('--smoke')) {
        const health = await fetch(base + '/healthz');
        if (!health.ok) throw Error('Desktop health failed');
        console.log('Desktop health PASS');
        app.quit();
        return;
      }
      const trusted = (event: Electron.IpcMainInvokeEvent) =>
        event.sender === window?.webContents &&
        allowedNavigation(event.senderFrame?.url || '', base);
      ipcMain.handle('desktop:autostart', (event, value?: boolean) => {
        if (!trusted(event)) throw Error('Untrusted renderer');
        if (value !== undefined && typeof value !== 'boolean') throw Error('Invalid preference');
        if (process.platform === 'linux')
          return linuxAutoStart(app.getPath('appData'), process.execPath, value);
        if (value !== undefined) app.setLoginItemSettings({ openAtLogin: value });
        return app.getLoginItemSettings().openAtLogin;
      });
      ipcMain.handle('desktop:notify', (event, title: unknown, body: unknown) => {
        if (!trusted(event) || typeof title !== 'string' || typeof body !== 'string')
          throw Error('Invalid notification');
        if (Notification.isSupported())
          new Notification({ title: title.slice(0, 100), body: body.slice(0, 200) }).show();
        return true;
      });
      const icon = nativeImage.createFromPath(join(app.getAppPath(), 'desktop/assets/icon.png'));
      if (process.platform === 'darwin') app.dock?.setIcon(icon);
      window = new BrowserWindow({
        icon,
        width: 1280,
        height: 850,
        show: false,
        webPreferences: {
          preload: join(app.getAppPath(), 'desktop-runtime/preload.cjs'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
          allowRunningInsecureContent: false,
        },
      });
      window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      window.webContents.on('will-navigate', (event, url) => {
        if (!allowedNavigation(url, base)) event.preventDefault();
      });
      window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) =>
        callback(false),
      );
      window.on('close', (event) => {
        if (!quitting) {
          event.preventDefault();
          window?.hide();
        }
      });
      await window.loadURL(base);
      window.show();
      // Original procedural tray artwork, not copied product artwork.
      const pixels = Buffer.alloc(16 * 16 * 4);
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const i = (y * 16 + x) * 4;
          const on =
            x >= 3 && x <= 12 && y >= 3 && y <= 12 && !(x >= 6 && x <= 9 && y >= 6 && y <= 9);
          pixels[i] = pixels[i + 1] = pixels[i + 2] = on ? 220 : 0;
          pixels[i + 3] = on ? 255 : 0;
        }
      tray = new Tray(nativeImage.createFromBitmap(pixels, { width: 16, height: 16 }));
      tray.setToolTip('AgentDesk');
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: 'Open workspace', click: () => window?.show() },
          { label: 'Quit', click: () => app.quit() },
        ]),
      );
      tray.on('click', () => window?.show());
    })
    .catch(() => {
      console.error(
        'Desktop startup failed. Check data permissions, system keyring and local service availability.',
      );
      app.exit(1);
    });
}
