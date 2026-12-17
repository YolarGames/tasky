const { app } = require('electron');
const { autoUpdater } = require('electron-updater');
const { log } = require('./activity-log');
const { preferences } = require('./preferences');
const { getMainWindow } = require('./widget-window');

let foundUpdate = null;

const errorAlreadyLoggedByErrorEvent = () => {};

const isReceivingUpdates = () => preferences.autoUpdate !== false;

function rememberFoundUpdate({ version, releaseNotes }) {
  log('update-available', version);
  foundUpdate = { version, releaseNotes };
  getMainWindow().webContents.send('app:update-found');
}

function startUpdateCheck() {
  if (!app.isPackaged || !isReceivingUpdates()) return;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.fullChangelog = true;
  autoUpdater.on('update-available', rememberFoundUpdate);
  autoUpdater.on('update-not-available', ({ version }) => log('update-not-available', version));
  autoUpdater.on('error', (error) => log('update-error', error.message));
  autoUpdater.checkForUpdates().catch(errorAlreadyLoggedByErrorEvent);
}

module.exports = { startUpdateCheck };
