import { app, BrowserWindow, ipcMain, Menu, shell } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { AppInfo, PlcSimuApi, UpdateProgress } from './api';
import { listProjects, openProjectsFolder, pickOpenFile, pickSaveFile, projectsDir, readProjectFile, saveProjectFile } from './projects';
import { isRepoUrl } from './rules';
import { checkForUpdates, downloadUpdate, gitInfo, pullGitUpdate } from './updater';

const PAGE = path.join(__dirname, '../dist/index.html');

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 700,
    title: 'PLC-SIMU',
    backgroundColor: '#e4e8eb',
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  window.once('ready-to-show', () => window.show());

  // The app is one local page with no links, so refuse to go anywhere else.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  void window.loadFile(PAGE);
}

/** Answer one call of the page's bridge. Only our own page, in the main frame, gets an answer. */
function handle(channel: Exclude<keyof PlcSimuApi, 'onUpdateProgress'>, answer: (window: BrowserWindow, ...args: unknown[]) => unknown): void {
  ipcMain.handle(channel, (event, ...args: unknown[]) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    const url = event.senderFrame?.url.split(/[?#]/)[0];
    if (!window || event.senderFrame !== event.sender.mainFrame || url !== pathToFileURL(PAGE).href) {
      throw new Error('This page may not use the desktop bridge.');
    }
    return answer(window, ...args);
  });
}

function createBridge(): void {
  let busy = false;
  /** One update at a time, with progress sent to the window that asked. */
  const updating = (work: (report: (p: UpdateProgress) => void, ...args: unknown[]) => Promise<void>) =>
    async (window: BrowserWindow, ...args: unknown[]) => {
      if (busy) throw new Error('An update is already running.');
      busy = true;
      try {
        await work((progress) => { if (!window.isDestroyed()) window.webContents.send('updateProgress', progress); }, ...args);
      } finally {
        busy = false;
      }
    };

  handle('getAppInfo', async (): Promise<AppInfo> => ({
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    isPackaged: app.isPackaged,
    projectsDir: projectsDir(),
    ...(await gitInfo()),
  }));
  handle('openProjectsFolder', openProjectsFolder);
  handle('listProjects', listProjects);
  handle('readProjectFile', (_window, name) => readProjectFile(name));
  handle('saveProjectFile', (_window, name, content) => saveProjectFile(name, content));
  handle('pickOpenFile', pickOpenFile);
  handle('pickSaveFile', pickSaveFile);
  handle('checkForUpdates', checkForUpdates);
  handle('downloadUpdate', updating((report, url, filename) => downloadUpdate(String(url), String(filename), report)));
  handle('pullGitUpdate', updating(pullGitUpdate));
  handle('relaunchApp', () => {
    app.relaunch();
    app.exit(0);
  });
  handle('openExternal', async (_window, url) => {
    if (typeof url !== 'string' || !isRepoUrl(url)) throw new Error('Only the PLC-SIMU pages on GitHub can be opened.');
    await shell.openExternal(url);
  });
}

function createMenu(): void {
  const isMac = process.platform === 'darwin';
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(isMac ? [{ role: 'appMenu' as const }] : []),
      { role: 'editMenu' },
      {
        label: 'View',
        submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }],
      },
      { role: 'windowMenu' },
    ]),
  );
}

if (!app.requestSingleInstanceLock()) {
  // A second copy would fight over the same saved work.
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  void app.whenReady().then(() => {
    createMenu();
    createBridge();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
