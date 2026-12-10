const { app, globalShortcut, ipcMain } = require('electron');
const { log } = require('./main/activity-log');
const { enableAutoStartOnFirstLaunch, getAutoStart, setAutoStart } = require('./main/auto-start');
const { saveLastSavedData, registerTaskStorageIpc } = require('./main/task-storage');
const { buildTrayMenu, createTray } = require('./main/tray-menu');
const { createWindow, getMainWindow, registerWidgetWindowIpc, showAndFocus, toggleVisibility } = require('./main/widget-window');

const APP_USER_MODEL_ID = 'com.tasky.widget';
const TOGGLE_VISIBILITY_SHORTCUT = 'Alt+Shift+T';

function registerAppIpc() {
  ipcMain.handle('app:get-autostart', () => getAutoStart());
  ipcMain.handle('app:set-autostart', (_event, enabled) => { setAutoStart(enabled); buildTrayMenu(); return getAutoStart(); });
  ipcMain.on('app:get-system-locale', (event) => { event.returnValue = app.getSystemLocale(); });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (getMainWindow()) showAndFocus(); });

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_USER_MODEL_ID);
    log('start', app.getVersion(), app.isPackaged ? 'installed' : 'dev', process.execPath);
    enableAutoStartOnFirstLaunch();
    registerAppIpc();
    registerTaskStorageIpc();
    registerWidgetWindowIpc({ onPinnedChanged: buildTrayMenu });
    createWindow();
    createTray();
    globalShortcut.register(TOGGLE_VISIBILITY_SHORTCUT, toggleVisibility);
  });

  app.on('before-quit', () => { app.isQuitting = true; saveLastSavedData(); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', (event) => event.preventDefault());
}
