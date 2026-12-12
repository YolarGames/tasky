const { app } = require('electron');
const { preferences, savePreferences } = require('./preferences');
const { PROJECT_ROOT } = require('./project-root');

function loginItemOptions() {
  return app.isPackaged ? {} : { path: process.execPath, args: [PROJECT_ROOT] };
}

function getAutoStart() {
  return app.getLoginItemSettings(loginItemOptions()).openAtLogin;
}

function setAutoStart(enabled) {
  app.setLoginItemSettings({ ...loginItemOptions(), openAtLogin: enabled });
  preferences.autoStart = enabled;
  preferences.autoStartExe = process.execPath;
  savePreferences();
}

function enableAutoStartOnFirstLaunch() {
  const isFirstLaunch = !preferences.autoStartInit;
  const movedFromDevToInstalled = preferences.autoStart !== false && preferences.autoStartExe !== process.execPath && app.isPackaged;
  if (!isFirstLaunch && !movedFromDevToInstalled) return;
  preferences.autoStartInit = true;
  setAutoStart(true);
}

module.exports = { getAutoStart, setAutoStart, enableAutoStartOnFirstLaunch };
