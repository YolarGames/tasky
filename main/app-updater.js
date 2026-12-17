const { app } = require('electron');
const { CancellationToken } = require('builder-util-runtime');
const { autoUpdater } = require('electron-updater');
const { log } = require('./activity-log');
const { preferences, savePreferences } = require('./preferences');
const { getMainWindow } = require('./widget-window');

const DOWNLOAD_ATTEMPTS = 2;
const DOWNLOAD_RETRY_DELAY_MS = 3000;
const DOWNLOAD_STALL_LIMIT_MS = 15000;

let foundUpdate = null;

const errorAlreadyLoggedByErrorEvent = () => {};
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

const isReceivingUpdates = () => preferences.autoUpdate !== false;

function setReceivingUpdates(enabled) {
  preferences.autoUpdate = enabled;
  savePreferences();
}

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
  autoUpdater.on('update-downloaded', ({ version }) => log('update-downloaded', version));
  autoUpdater.on('error', (error) => log('update-error', error.message));
  autoUpdater.checkForUpdates().catch(errorAlreadyLoggedByErrorEvent);
}

function getFoundUpdate() {
  if (!foundUpdate) return null;
  return { ...foundUpdate, seen: preferences.seenUpdateVersion === foundUpdate.version };
}

function markUpdateSeen() {
  preferences.seenUpdateVersion = foundUpdate.version;
  savePreferences();
}

async function downloadUnlessStalled() {
  const cancellationToken = new CancellationToken();
  let stallTimer = null;
  const restartStallTimer = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => { log('update-download-stalled'); cancellationToken.cancel(); }, DOWNLOAD_STALL_LIMIT_MS);
  };
  autoUpdater.on('download-progress', restartStallTimer);
  restartStallTimer();
  try {
    await autoUpdater.downloadUpdate(cancellationToken);
  } finally {
    clearTimeout(stallTimer);
    autoUpdater.off('download-progress', restartStallTimer);
  }
}

async function downloadUpdate() {
  for (let attempt = 1; attempt <= DOWNLOAD_ATTEMPTS; attempt++) {
    try {
      await downloadUnlessStalled();
      return true;
    } catch {
      if (attempt < DOWNLOAD_ATTEMPTS) await wait(DOWNLOAD_RETRY_DELAY_MS);
    }
  }
  return false;
}

const installUpdate = () => autoUpdater.quitAndInstall(true, true);

module.exports = { downloadUpdate, getFoundUpdate, installUpdate, isReceivingUpdates, markUpdateSeen, setReceivingUpdates, startUpdateCheck };
