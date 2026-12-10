const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { log } = require('./main/activity-log');
const { TEMP_SUFFIX, toJson, withRetries, writeFileAtomically } = require('./main/file-writing');
const { preferences, savePreferences } = require('./main/preferences');
const { saveLastSavedData, registerTaskStorageIpc } = require('./main/task-storage');

const COLLAPSED_WIDTH = 400;
const EXPANDED_WIDTH = 780;
const MINI_HEIGHT = 78;
const SCREEN_MARGIN = 16;
const SHADOW_GUTTER = 10;
const DEFAULT_HEIGHT = 860;
const OFFSCREEN_TOLERANCE = 50;
const WINDOW_ICON_SIZE = 256;
const TRAY_ICON_SIZE = 32;
const RESIZE_FOLLOW_INTERVAL_MS = 16;
const BRIDGE_RELOAD_ATTEMPTS = 5;
const BRIDGE_RELOAD_BACKOFF_MS = 400;

let mainWindow = null;
let tray = null;
let isExpanded = false;
let expandSide = 'right';
let isMini = false;
let fullHeight = DEFAULT_HEIGHT;
let minHeight = 0;
let resizeDrag = null;

function loginItemOptions() {
  return app.isPackaged ? {} : { path: process.execPath, args: [path.resolve(__dirname)] };
}
function getAutoStart() {
  return app.getLoginItemSettings(loginItemOptions()).openAtLogin;
}
function setAutoStart(enabled) {
  app.setLoginItemSettings({ ...loginItemOptions(), openAtLogin: enabled });
  preferences.autoStart = enabled;
  preferences.autoStartExe = process.execPath;
  savePreferences();
  buildTrayMenu();
}

function appIcon(size) {
  return nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: size, height: size, quality: 'best' });
}

function workAreaFor(bounds) {
  return screen.getDisplayMatching(bounds).workArea;
}

function isOnConnectedScreen(position) {
  return screen.getAllDisplays().some(({ workArea }) =>
    position.x >= workArea.x - OFFSCREEN_TOLERANCE && position.x < workArea.x + workArea.width - OFFSCREEN_TOLERANCE &&
    position.y >= workArea.y - OFFSCREEN_TOLERANCE && position.y < workArea.y + workArea.height - OFFSCREEN_TOLERANCE);
}

function createWindow() {
  const primaryWorkArea = screen.getPrimaryDisplay().workArea;
  fullHeight = preferences.height ? Math.min(preferences.height, primaryWorkArea.height) : Math.min(DEFAULT_HEIGHT, primaryWorkArea.height - SCREEN_MARGIN * 2);

  let x = primaryWorkArea.x + primaryWorkArea.width - COLLAPSED_WIDTH - SCREEN_MARGIN + SHADOW_GUTTER;
  let y = primaryWorkArea.y + SCREEN_MARGIN;
  if (preferences.bounds) {
    if (isOnConnectedScreen(preferences.bounds)) ({ x, y } = preferences.bounds);
    const workArea = workAreaFor({ x, y, width: COLLAPSED_WIDTH, height: fullHeight });
    y = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - fullHeight));
  }

  mainWindow = new BrowserWindow({
    x, y,
    width: COLLAPSED_WIDTH,
    height: fullHeight,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: !!preferences.pinned,
    show: false,
    icon: appIcon(WINDOW_ICON_SIZE),
    title: 'tasky',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.show());

  let bridgeReloads = 0;
  mainWindow.webContents.on('preload-error', (_event, preloadPath, error) => log('preload error:', preloadPath, error && error.message));
  mainWindow.webContents.on('render-process-gone', (_event, details) => { log('renderer gone:', details.reason); if (!app.isQuitting) mainWindow.reload(); });
  mainWindow.webContents.on('did-finish-load', async () => {
    const bridgeReady = await mainWindow.webContents.executeJavaScript('!!window.tasky').catch(() => false);
    if (!bridgeReady) {
      log('bridge missing after load, reload #' + (bridgeReloads + 1));
      if (bridgeReloads++ < BRIDGE_RELOAD_ATTEMPTS) setTimeout(() => mainWindow.reload(), BRIDGE_RELOAD_BACKOFF_MS * bridgeReloads);
    }
  });
  mainWindow.on('session-end', () => { log('windows session ending'); saveLastSavedData(); });

  mainWindow.on('moved', rememberCollapsedPosition);

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) { event.preventDefault(); mainWindow.hide(); }
  });
}

const EXPANSION_WIDTH = EXPANDED_WIDTH - COLLAPSED_WIDTH;

function rememberCollapsedPosition() {
  const bounds = mainWindow.getBounds();
  const collapsedX = isExpanded && expandSide === 'left' ? bounds.x + EXPANSION_WIDTH : bounds.x;
  preferences.bounds = { x: collapsedX, y: bounds.y };
  savePreferences();
}

function setBounds(bounds) {
  mainWindow.setResizable(true);
  mainWindow.setBounds(bounds);
  mainWindow.setResizable(false);
}

function showAndFocus() {
  mainWindow.show();
  mainWindow.focus();
}

function toggleVisibility() {
  if (!mainWindow) return;
  if (mainWindow.isVisible() && mainWindow.isFocused()) mainWindow.hide();
  else showAndFocus();
}

function quitApp() {
  app.isQuitting = true;
  app.quit();
}

function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show tasky', click: showAndFocus },
    { label: 'Hide', click: () => mainWindow.hide() },
    { type: 'separator' },
    { label: 'Start with Windows', type: 'checkbox', checked: getAutoStart(), click: (menuItem) => setAutoStart(menuItem.checked) },
    { label: 'Always on top', type: 'checkbox', checked: !!preferences.pinned, click: (menuItem) => setPinned(menuItem.checked) },
    { label: 'Change tasks folder…', click: () => { showAndFocus(); mainWindow.webContents.send('data:change-folder-requested'); } },
    { label: 'Reset position', click: resetPosition },
    { type: 'separator' },
    { label: 'Quit', click: quitApp },
  ]));
}

function setPinned(pinned) {
  preferences.pinned = pinned;
  savePreferences();
  mainWindow.setAlwaysOnTop(pinned);
  mainWindow.webContents.send('pinned-changed', pinned);
  buildTrayMenu();
}

function resetPosition() {
  const workArea = screen.getPrimaryDisplay().workArea;
  const { width, height } = mainWindow.getBounds();
  setBounds({ x: workArea.x + workArea.width - width - SCREEN_MARGIN + SHADOW_GUTTER, y: workArea.y + SCREEN_MARGIN, width, height });
  expandSide = 'left';
  mainWindow.emit('moved');
  mainWindow.show();
}

function sideWithRoomToExpand(bounds) {
  const workArea = workAreaFor(bounds);
  return bounds.x + EXPANDED_WIDTH <= workArea.x + workArea.width ? 'right' : 'left';
}

ipcMain.handle('win:expand-side', () => sideWithRoomToExpand(mainWindow.getBounds()));

ipcMain.handle('win:set-expanded', (_event, expand) => {
  const bounds = mainWindow.getBounds();
  if (expand && !isExpanded) {
    expandSide = sideWithRoomToExpand(bounds);
    isExpanded = true;
    const x = expandSide === 'left' ? bounds.x - EXPANSION_WIDTH : bounds.x;
    setBounds({ x, y: bounds.y, width: EXPANDED_WIDTH, height: bounds.height });
  } else if (!expand && isExpanded) {
    isExpanded = false;
    const x = expandSide === 'left' ? bounds.x + EXPANSION_WIDTH : bounds.x;
    setBounds({ x, y: bounds.y, width: COLLAPSED_WIDTH, height: bounds.height });
  }
  return expandSide;
});

ipcMain.handle('win:set-mini', (_event, mini) => {
  isMini = mini;
  const bounds = mainWindow.getBounds();
  let y = bounds.y;
  if (!mini) {
    const workArea = workAreaFor(bounds);
    y = Math.max(workArea.y, Math.min(y, workArea.y + workArea.height - fullHeight));
  }
  setBounds({ x: bounds.x, y, width: bounds.width, height: mini ? MINI_HEIGHT : fullHeight });
  return isMini;
});

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));

ipcMain.on('win:set-min-height', (_event, height) => {
  minHeight = height;
  fullHeight = Math.max(fullHeight, minHeight);
  const bounds = mainWindow.getBounds();
  if (!isMini && bounds.height < minHeight) setBounds({ ...bounds, height: minHeight });
});

function followResizeDrag() {
  const { startBounds, startCursorY, workArea } = resizeDrag;
  const cursorDeltaY = screen.getCursorScreenPoint().y - startCursorY;
  const height = clamp(startBounds.height + cursorDeltaY, minHeight, workArea.y + workArea.height - startBounds.y);
  if (mainWindow.getBounds().height !== height) setBounds({ ...startBounds, height });
}

ipcMain.on('win:resize-start', () => {
  const startBounds = mainWindow.getBounds();
  resizeDrag = { startBounds, startCursorY: screen.getCursorScreenPoint().y, workArea: workAreaFor(startBounds) };
  resizeDrag.followTimer = setInterval(followResizeDrag, RESIZE_FOLLOW_INTERVAL_MS);
});

ipcMain.on('win:resize-end', () => {
  clearInterval(resizeDrag.followTimer);
  resizeDrag = null;
  fullHeight = mainWindow.getBounds().height;
  preferences.height = fullHeight;
  savePreferences();
});

ipcMain.on('win:hide', () => mainWindow.hide());
ipcMain.handle('win:toggle-pin', () => { setPinned(!preferences.pinned); return preferences.pinned; });
ipcMain.handle('win:get-pin', () => !!preferences.pinned);
ipcMain.handle('app:get-autostart', () => getAutoStart());
ipcMain.handle('app:set-autostart', (_event, enabled) => { setAutoStart(enabled); return getAutoStart(); });
ipcMain.on('app:get-system-locale', (event) => { event.returnValue = app.getSystemLocale(); });
ipcMain.on('app:quit', quitApp);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (mainWindow) showAndFocus(); });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.tasky.widget');

    log('start', app.getVersion(), app.isPackaged ? 'installed' : 'dev', process.execPath);

    const isFirstLaunch = !preferences.autoStartInit;
    const movedFromDevToInstalled = preferences.autoStart !== false && preferences.autoStartExe !== process.execPath && app.isPackaged;
    if (isFirstLaunch) {
      preferences.autoStartInit = true;
      setAutoStart(true);
    } else if (movedFromDevToInstalled) {
      setAutoStart(true);
    }

    registerTaskStorageIpc();
    createWindow();

    tray = new Tray(appIcon(TRAY_ICON_SIZE));
    tray.setToolTip('tasky');
    tray.on('click', toggleVisibility);
    buildTrayMenu();

    globalShortcut.register('Alt+Shift+T', toggleVisibility);
  });

  app.on('before-quit', () => { app.isQuitting = true; saveLastSavedData(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', (event) => event.preventDefault());
}
