import { readWindowState, writeWindowState } from './window-state';
import { readFileSync } from 'node:fs';
import { UpdateManager, numericVersion } from './update-manager';
import { waitingQuestionCount } from './questions-count';
import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  nativeImage,
  utilityProcess,
  safeStorage,
  screen,
  ipcMain,
  Notification,
} from 'electron';
import { join } from 'node:path';
import { desktopKey, allowedNavigation, linuxAutoStart, secureStoreUsable } from './security';
import { deepLinksFromArgv, DeepLinkHolder, type DeepLink } from '../server/deep-link-router';
import { startUpdateSchedule } from './update-schedule';
let window: BrowserWindow | undefined,
  tray: Tray | undefined,
  child: ReturnType<typeof utilityProcess.fork> | undefined,
  base = '';
let updateSchedule: ReturnType<typeof startUpdateSchedule> | undefined;
let quitting = false;
// Spec file 01 section 1 item 5: deep-link addresses from secondary launches are forwarded to the router.
const deepLinks = new DeepLinkHolder();
function holdLast(links: DeepLink[]) {
  const last = links.at(-1);
  if (last) deepLinks.holdLink(last);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.setAsDefaultProtocolClient('agentdesk');
  holdLast(deepLinksFromArgv(process.argv).links);
  app.on('second-instance', (_event, argv) => {
    holdLast(deepLinksFromArgv(argv).links);
    window?.show();
    window?.focus();
  });
  app.on('open-url', (event, url) => {
    event.preventDefault();
    try {
      deepLinks.accept(url);
    } catch {
      // A refused address is dropped; the router names the reason in its tests.
    }
  });
  app.on('window-all-closed', () => {});
  app.on('before-quit', () => {
    quitting = true;
    updateSchedule?.stop();
    child?.kill();
  });
  void app
    .whenReady()
    .then(async () => {
      process.chdir(app.getAppPath());
      const root = join(app.getPath('userData'), 'data');
      const key = desktopKey(root, {
        available: () =>
          secureStoreUsable({
            platform: process.platform,
            encryptionAvailable: safeStorage.isEncryptionAvailable(),
            backend: process.platform === 'linux' ? safeStorage.getSelectedStorageBackend() : '',
          }),
        encrypt: (s) => safeStorage.encryptString(s),
        decrypt: (b) => safeStorage.decryptString(b),
      });
      const isolatedSmoke =
        process.argv.includes('--smoke') &&
        !app.isPackaged &&
        process.env.AGENTDESK_SAFE_MODE === '1';
      if (!key && !isolatedSmoke)
        throw Error(
          'A working system keyring is required for desktop secret storage. Unlock or configure the OS keyring, then restart.',
        );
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
      const updateUrl = process.env.AGENTDESK_UPDATE_URL,
        updateKey = process.env.AGENTDESK_UPDATE_PUBLIC_KEY_FILE;
      let updater: UpdateManager | undefined;
      try {
        if (app.isPackaged && updateUrl && updateKey) {
          const manager = new UpdateManager(join(app.getPath('userData'), 'updates'), {
            manifestUrl: updateUrl,
            publicKey: readFileSync(updateKey, 'utf8'),
            platform: process.platform + '-' + process.arch,
            current: numericVersion(app.getVersion()),
          });
          manager.confirm(numericVersion(app.getVersion()));
          updater = manager;
          updateSchedule = startUpdateSchedule({
            launchedAt: Date.now(),
            check: () => manager.check(),
            onError: () => undefined,
          });
        }
      } catch {
        updater = undefined;
      }
      ipcMain.handle('desktop:update', async (event, action: unknown) => {
        if (!trusted(event)) throw Error('Untrusted renderer');
        const identity = await (
          await window!.webContents.session.fetch(base + '/api/session')
        ).json();
        if (identity.user?.role !== 'owner')
          throw Error('Workspace owner sign-in required for desktop updates');
        if (!updater)
          return {
            configured: false,
            reason:
              'A packaged app, operator HTTPS update feed and independent public trust-root file are required. Automatic installation is disabled.',
          };
        if (action === 'status') return updater.status();
        try {
          if (action === 'check')
            return { available: true, version: (await updater.check()).version };
          if (action === 'stage') return await updater.stage();
          if (action === 'install' || action === 'rollback') {
            // The true number of waiting questions from the attached server; any failure refuses the launch.
            const result = await updater.launch(action === 'rollback', undefined, () =>
              waitingQuestionCount(base, (url, init) =>
                window!.webContents.session.fetch(url, init as any),
              ),
            );
            app.quit();
            return result;
          }
          throw Error('Unknown update operation');
        } catch {
          throw Error(
            'Signed update operation refused. Check feed availability, trust root, version, platform and artifact integrity.',
          );
        }
      });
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
      const statePath = join(app.getPath('userData'), 'window-state.json');
      const savedWindow = readWindowState(
        statePath,
        screen.getAllDisplays().map((d) => d.workArea),
      );
      window = new BrowserWindow({
        icon,
        x: savedWindow.x,
        y: savedWindow.y,
        width: savedWindow.width,
        height: savedWindow.height,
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
      if (savedWindow.maximized) window.maximize();
      let boundsTimer: ReturnType<typeof setTimeout> | undefined;
      const saveBounds = () => {
        clearTimeout(boundsTimer);
        if (window && !window.isDestroyed()) {
          const value = { ...window.getNormalBounds(), maximized: window.isMaximized() };
          if (!writeWindowState(statePath, value)) console.warn('Window state could not be saved.');
        }
      };
      const deferBounds = () => {
        clearTimeout(boundsTimer);
        boundsTimer = setTimeout(saveBounds, 250);
      };
      window.on('resize', deferBounds);
      window.on('move', deferBounds);
      window.on('close', saveBounds);
      window.on('closed', () => clearTimeout(boundsTimer));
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
      tray = new Tray(icon.resize({ width: 16, height: 16 }));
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
