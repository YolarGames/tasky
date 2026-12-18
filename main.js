const { app, globalShortcut, ipcMain } = require('electron');
const { log } = require('./main/activity-log');
const { downloadUpdate, getFoundUpdate, installUpdate, isReceivingUpdates, markUpdateSeen, setReceivingUpdates, startUpdateCheck } = require('./main/app-updater');
const { enableAutoStartOnFirstLaunch, getAutoStart, setAutoStart } = require('./main/auto-start');
const { registerExternalLinksIpc } = require('./main/external-links');
const { preferences, savePreferences } = require('./main/preferences');
const { registerTaskRemindersIpc } = require('./main/task-reminders');
const { registerTaskStorageIpc, requestTaskRefreshes } = require('./main/task-storage');
const { buildTrayMenu, createTray } = require('./main/tray-menu');
const { createWindow, getMainWindow, registerWidgetWindowIpc, showAndFocus, toggleVisibility } = require('./main/widget-window');

const APP_USER_MODEL_ID = 'com.tasky.widget';
const TOGGLE_VISIBILITY_SHORTCUT = 'Alt+Shift+T';

function registerAppIpc() {
  ipcMain.handle('app:get-autostart', () => getAutoStart());
  ipcMain.handle('app:set-autostart', (_event, enabled) => { setAutoStart(enabled); buildTrayMenu(); return getAutoStart(); });
  ipcMain.handle('app:get-auto-update', () => isReceivingUpdates());
  ipcMain.handle('app:set-auto-update', (_event, enabled) => setReceivingUpdates(enabled));
  ipcMain.handle('app:get-update', () => getFoundUpdate());
  ipcMain.handle('app:mark-update-seen', () => markUpdateSeen());
  ipcMain.handle('app:download-update', () => downloadUpdate());
  ipcMain.handle('app:install-update', () => installUpdate());
  ipcMain.on('app:get-system-locale', (event) => { event.returnValue = app.getSystemLocale(); });
  ipcMain.on('settings:load', (event) => { event.returnValue = preferences.settings ?? {}; });
  ipcMain.on('settings:save', (_event, settings) => { preferences.settings = settings; savePreferences(); });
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
    registerExternalLinksIpc();
    registerTaskStorageIpc();
    registerTaskRemindersIpc();
    registerWidgetWindowIpc({ onPinnedChanged: buildTrayMenu });
    createWindow();
    requestTaskRefreshes(getMainWindow());
    createTray();
    startUpdateCheck();
    globalShortcut.register(TOGGLE_VISIBILITY_SHORTCUT, toggleVisibility);
  });

  app.on('before-quit', () => { app.isQuitting = true; });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', (event) => event.preventDefault());
}
