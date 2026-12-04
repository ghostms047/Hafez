import {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  dialog,
  globalShortcut,
  ipcMain,
  nativeImage,
  net,
  protocol,
  screen,
  shell,
} from 'electron';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST_DIR = path.join(__dirname, '..', 'dist');
const PRELOAD = path.join(__dirname, 'preload.cjs');
const ICON_PATH = path.join(__dirname, '..', 'build', 'icon.png');
const IS_DEV = Boolean(process.env.HAFEZ_DEV_URL);

let mainWindow: BrowserWindow | null = null;
let miniWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let quitting = false;

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
]);

const appUrl = (hash = ''): string =>
  IS_DEV ? `${process.env.HAFEZ_DEV_URL}${hash}` : `app://hafez/index.html${hash}`;

const registerAppProtocol = (): void => {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/' || pathname === '') pathname = '/index.html';
    const filePath = path.join(DIST_DIR, path.normalize(pathname).replace(/^(\.\.[/\\])+/, ''));
    if (!filePath.startsWith(DIST_DIR)) {
      return new Response('Not found', { status: 404 });
    }
    try {
      return await net.fetch(pathToFileURL(filePath).toString());
    } catch {
      // SPA fallback
      return net.fetch(pathToFileURL(path.join(DIST_DIR, 'index.html')).toString());
    }
  });
};

const createMainWindow = (): void => {
  const bounds = screen.getPrimaryDisplay().workAreaSize;
  mainWindow = new BrowserWindow({
    width: Math.min(1440, Math.max(1120, bounds.width - 160)),
    height: Math.min(920, Math.max(720, bounds.height - 120)),
    minWidth: 1040,
    minHeight: 680,
    show: false,
    frame: false,
    backgroundColor: '#F2F0EA',
    title: 'Hafez',
    icon: existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: true,
    },
  });

  if (IS_DEV) {
    void mainWindow.loadURL(appUrl());
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    void mainWindow.loadURL(appUrl());
  }

  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('maximize', () => mainWindow?.webContents.send('window:maximized', true));
  mainWindow.on('unmaximize', () => mainWindow?.webContents.send('window:maximized', false));
  mainWindow.on('enter-full-screen', () => mainWindow?.webContents.send('window:fullscreen', true));
  mainWindow.on('leave-full-screen', () => mainWindow?.webContents.send('window:fullscreen', false));

  mainWindow.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    mainWindow?.hide();
    if (tray && process.platform === 'win32') {
      tray.displayBalloon?.({
        title: 'Hafez is still running',
        content: 'Timers keep going in the system tray. Quit from the tray menu to close completely.',
        iconType: 'info',
      });
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
};

const createMiniWindow = (): void => {
  if (miniWindow && !miniWindow.isDestroyed()) {
    miniWindow.show();
    miniWindow.focus();
    return;
  }
  miniWindow = new BrowserWindow({
    width: 360,
    height: 470,
    minWidth: 260,
    minHeight: 220,
    frame: false,
    alwaysOnTop: true,
    resizable: true,
    skipTaskbar: false,
    show: false,
    title: 'Hafez MiniNote',
    backgroundColor: '#FBFAF6',
    icon: existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  void miniWindow.loadURL(appUrl('#/mininote'));
  miniWindow.once('ready-to-show', () => miniWindow?.show());
  miniWindow.on('closed', () => {
    miniWindow = null;
  });
};

const closeMiniWindow = (): void => {
  if (miniWindow && !miniWindow.isDestroyed()) miniWindow.close();
  miniWindow = null;
};

const createTray = (): void => {
  const iconFile = path.join(__dirname, '..', 'build', 'tray.png');
  const icon = existsSync(iconFile)
    ? nativeImage.createFromPath(iconFile)
    : existsSync(ICON_PATH)
      ? nativeImage.createFromPath(ICON_PATH).resize({ width: 16, height: 16 })
      : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip('Hafez — Study Companion');
  const menu = Menu.buildFromTemplate([
    {
      label: 'Open Hafez',
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    { label: 'Toggle MiniNote', click: () => (miniWindow ? closeMiniWindow() : createMiniWindow()) },
    { type: 'separator' },
    { label: 'Focus mode', click: () => mainWindow?.webContents.send('app:navigate', 'study') },
    { label: 'New task', click: () => mainWindow?.webContents.send('app:shortcut', 'new-task') },
    { type: 'separator' },
    {
      label: 'Quit Hafez',
      click: () => {
        quitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
};

const safeExternal = (url: string): void => {
  if (/^https:\/\//i.test(url)) void shell.openExternal(url);
};

const registerIpc = (): void => {
  ipcMain.on('window:minimize', () => mainWindow?.minimize());
  ipcMain.on('window:toggle-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.on('window:close', () => mainWindow?.close());
  ipcMain.on('window:set-fullscreen', (_event, value: boolean) => {
    mainWindow?.setFullScreen(Boolean(value));
  });
  ipcMain.handle('window:is-fullscreen', () => mainWindow?.isFullScreen() ?? false);

  ipcMain.handle(
    'file:save',
    async (
      _event,
      request: {
        defaultName: string;
        data: string | Uint8Array;
        filters?: { name: string; extensions: string[] }[];
      },
    ) => {
      if (!mainWindow) return { saved: false, error: 'No window' };
      const result = await dialog.showSaveDialog(mainWindow, {
        defaultPath: path.join(app.getPath('documents'), request.defaultName),
        filters: request.filters ?? [{ name: 'All files', extensions: ['*'] }],
      });
      if (result.canceled || !result.filePath) return { saved: false };
      try {
        const buffer =
          typeof request.data === 'string' ? Buffer.from(request.data, 'utf8') : Buffer.from(request.data);
        await writeFile(result.filePath, buffer);
        return { saved: true, path: result.filePath };
      } catch (error) {
        return { saved: false, error: error instanceof Error ? error.message : 'Write failed' };
      }
    },
  );

  ipcMain.handle('file:print-pdf', async (_event, request: { html: string; defaultName: string }) => {
    if (!mainWindow) return { saved: false, error: 'No window' };
    let printWindow: BrowserWindow | null = null;
    try {
      const tempDir = await mkdtemp(path.join(tmpdir(), 'hafez-pdf-'));
      const filePath = path.join(tempDir, 'document.html');
      await writeFile(filePath, request.html, 'utf8');
      printWindow = new BrowserWindow({
        show: false,
        webPreferences: { javascript: false, sandbox: true },
      });
      await printWindow.loadFile(filePath);
      const pdf = await printWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
      });
      const result = await dialog.showSaveDialog(mainWindow, {
        defaultPath: path.join(app.getPath('documents'), request.defaultName),
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      });
      if (result.canceled || !result.filePath) return { saved: false };
      await writeFile(result.filePath, pdf);
      return { saved: true, path: result.filePath };
    } catch (error) {
      return { saved: false, error: error instanceof Error ? error.message : 'PDF export failed' };
    } finally {
      printWindow?.destroy();
    }
  });

  ipcMain.on('notify', (_event, payload: { title: string; body: string }) => {
    if (!Notification.isSupported()) return;
    new Notification({
      title: payload.title,
      body: payload.body,
      icon: existsSync(ICON_PATH) ? ICON_PATH : undefined,
      silent: false,
    }).show();
  });

  ipcMain.on('shell:open', (_event, url: string) => safeExternal(url));

  ipcMain.handle('mini:is-open', () => Boolean(miniWindow && !miniWindow.isDestroyed()));
  ipcMain.on('mini:open', () => createMiniWindow());
  ipcMain.on('mini:close', () => closeMiniWindow());
  ipcMain.on('mini:opacity', (_event, value: number) => {
    if (miniWindow && !miniWindow.isDestroyed()) {
      miniWindow.setOpacity(Math.min(1, Math.max(0.2, Number(value) || 1)));
    }
  });
  ipcMain.on('mini:always-on-top', (_event, value: boolean) => {
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.setAlwaysOnTop(Boolean(value), 'floating');
  });
  ipcMain.on('mini:locked', (_event, value: boolean) => {
    if (miniWindow && !miniWindow.isDestroyed()) miniWindow.setResizable(!value);
  });

  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:read-file', async (_event, filePath: string) => {
    try {
      const buffer = await readFile(filePath);
      return { ok: true, data: buffer };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'Read failed' };
    }
  });
};

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.hafez.study');
    Menu.setApplicationMenu(null);
    registerAppProtocol();
    registerIpc();
    createMainWindow();
    createTray();

    globalShortcut.register('CommandOrControl+Shift+M', () => {
      if (miniWindow && !miniWindow.isDestroyed()) closeMiniWindow();
      else createMiniWindow();
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
      else mainWindow?.show();
    });
  });

  app.on('window-all-closed', () => {
    // The app lives in the tray on Windows/Linux; quitting happens from the tray
    // menu or Cmd+Q on macOS.
    if (process.platform === 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    quitting = true;
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });
}
