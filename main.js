const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { log } = require('./main/activity-log');
const { TEMP_SUFFIX, toJson, withRetries, writeFileAtomically } = require('./main/file-writing');
const { preferences, savePreferences } = require('./main/preferences');
const { saveLastSavedData, registerTaskStorageIpc } = require('./main/task-storage');
const { getAutoStart, setAutoStart, enableAutoStartOnFirstLaunch } = require('./main/auto-start');
const { appIcon } = require('./main/app-icon');
const { getMainWindow, createWindow, showAndFocus, toggleVisibility, quitApp, setPinned, resetPosition, registerWidgetWindowIpc } = require('./main/widget-window');

const TRAY_ICON_SIZE = 32;

let tray = null;

function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show tasky', click: showAndFocus },
    { label: 'Hide', click: () => getMainWindow().hide() },
    { type: 'separator' },
    { label: 'Start with Windows', type: 'checkbox', checked: getAutoStart(), click: (menuItem) => { setAutoStart(menuItem.checked); buildTrayMenu(); } },
    { label: 'Always on top', type: 'checkbox', checked: !!preferences.pinned, click: (menuItem) => { setPinned(menuItem.checked); buildTrayMenu(); } },
    { label: 'Change tasks folder…', click: () => { showAndFocus(); getMainWindow().webContents.send('data:change-folder-requested'); } },
    { label: 'Reset position', click: resetPosition },
    { type: 'separator' },
    { label: 'Quit', click: quitApp },
  ]));
}

ipcMain.handle('app:get-autostart', () => getAutoStart());
ipcMain.handle('app:set-autostart', (_event, enabled) => { setAutoStart(enabled); buildTrayMenu(); return getAutoStart(); });
ipcMain.on('app:get-system-locale', (event) => { event.returnValue = app.getSystemLocale(); });

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (getMainWindow()) showAndFocus(); });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.tasky.widget');

    log('start', app.getVersion(), app.isPackaged ? 'installed' : 'dev', process.execPath);

    enableAutoStartOnFirstLaunch();

    registerTaskStorageIpc();
    registerWidgetWindowIpc({ onPinnedChanged: buildTrayMenu });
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
