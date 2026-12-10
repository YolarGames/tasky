const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { log } = require('./activity-log');
const { TEMP_SUFFIX, toJson, withRetries, writeFileAtomically } = require('./file-writing');
const { preferences, savePreferences } = require('./preferences');

const READ_RETRY_ATTEMPTS = 6;
const ISO_DATE_LENGTH = 10;
const DAILY_BACKUPS_KEPT = 7;
const DATA_FILE_NAME = 'tasky.json';
const BACKUP_FILE_NAME = 'tasky.bak.json';
const BACKUPS_FOLDER_NAME = 'backups';
const DAILY_BACKUP_PREFIX = 'tasky-';

const getDataFolder = () => preferences.dataDir || app.getPath('userData');
const dataFolderPath = (fileName) => path.join(getDataFolder(), fileName);
const isTaskData = (data) => data && Array.isArray(data.categories) && Array.isArray(data.tasks);

function loadData() {
  const result = loadDataFrom(getDataFolder());
  if (result.status === 'ok') backupOnce(result.data);
  if (result.status === 'empty' && preferences.dataDir) return { status: 'unavailable', dir: preferences.dataDir };
  return result;
}

function loadDataFrom(folder) {
  const dataFile = path.join(folder, DATA_FILE_NAME);
  const candidates = [dataFile, dataFile + TEMP_SUFFIX, path.join(folder, BACKUP_FILE_NAME)];
  if (!candidates.some((candidate) => fs.existsSync(candidate))) { log('load: no data yet (first run)'); return { status: 'empty' }; }
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    try {
      const data = withRetries(() => JSON.parse(fs.readFileSync(candidate, 'utf8')), 'read ' + path.basename(candidate), READ_RETRY_ATTEMPTS);
      if (isTaskData(data)) {
        if (candidate !== dataFile) log('load: recovered from', path.basename(candidate));
        return { status: 'ok', data };
      }
    } catch {}
  }
  log('load: data file exists but could not be read');
  return { status: 'error' };
}

let backedUpThisSession = false;

function backupOnce(data) {
  if (backedUpThisSession) return;
  backedUpThisSession = true;
  try {
    const text = toJson(data);
    writeFileAtomically(dataFolderPath(BACKUP_FILE_NAME), text);
    const backupsFolder = dataFolderPath(BACKUPS_FOLDER_NAME);
    fs.mkdirSync(backupsFolder, { recursive: true });
    const today = new Date().toISOString().slice(0, ISO_DATE_LENGTH);
    fs.writeFileSync(path.join(backupsFolder, `${DAILY_BACKUP_PREFIX}${today}.json`), text);
    fs.readdirSync(backupsFolder).filter((fileName) => fileName.startsWith(DAILY_BACKUP_PREFIX)).sort().slice(0, -DAILY_BACKUPS_KEPT)
      .forEach((fileName) => fs.unlinkSync(path.join(backupsFolder, fileName)));
  } catch (error) { log('backup failed:', error.message); }
}

let lastSavedData = null;

function saveData(data) {
  if (!isTaskData(data)) { log('save: rejected invalid data'); return false; }
  lastSavedData = data;
  try { writeFileAtomically(dataFolderPath(DATA_FILE_NAME), toJson(data)); return true; } catch { return false; }
}

async function changeDataFolder(parentWindow) {
  const selection = await dialog.showOpenDialog(parentWindow, { title: 'Choose tasks folder', defaultPath: getDataFolder(), properties: ['openDirectory', 'createDirectory'] });
  if (selection.canceled) return { status: 'canceled' };
  const folder = selection.filePaths[0];
  const found = loadDataFrom(folder);
  if (found.status === 'error') {
    await dialog.showMessageBox(parentWindow, { type: 'error', title: 'tasky', message: 'Couldn’t read the tasks in that folder.', detail: `${path.join(folder, DATA_FILE_NAME)} is damaged or isn’t a tasky file.\n\nYour tasks are still saved in ${getDataFolder()}` });
    return { status: 'error' };
  }
  if (found.status === 'empty') {
    if (!lastSavedData) {
      await dialog.showMessageBox(parentWindow, { type: 'error', title: 'tasky', message: 'That folder has no tasks.', detail: `Your tasks haven't loaded yet, so there is nothing to copy into ${folder}.\n\nPick a folder that has a tasky.json.` });
      return { status: 'error' };
    }
    try { writeFileAtomically(path.join(folder, DATA_FILE_NAME), toJson(lastSavedData)); } catch (error) {
      await dialog.showMessageBox(parentWindow, { type: 'error', title: 'tasky', message: 'Couldn’t save tasks in that folder.', detail: `${error.message}\n\nYour tasks are still saved in ${getDataFolder()}` });
      return { status: 'error' };
    }
  }
  preferences.dataDir = folder;
  savePreferences();
  log('data folder:', folder, found.status === 'ok' ? '(loaded existing tasks)' : '(copied current tasks)');
  if (found.status === 'ok') lastSavedData = found.data;
  backedUpThisSession = false;
  backupOnce(lastSavedData);
  return found.status === 'ok' ? { status: 'loaded', dir: folder, data: found.data } : { status: 'copied', dir: folder };
}

function saveLastSavedData() {
  if (lastSavedData) saveData(lastSavedData);
}

function registerTaskStorageIpc() {
  ipcMain.handle('data:load', () => loadData());
  ipcMain.on('data:save', (_event, data) => saveData(data));
  ipcMain.on('data:save-sync', (event, data) => { event.returnValue = saveData(data); });
  ipcMain.handle('data:change-folder', (event) => changeDataFolder(BrowserWindow.fromWebContents(event.sender)));
  ipcMain.on('app:open-data', () => shell.openPath(getDataFolder()));
}

module.exports = { saveLastSavedData, registerTaskStorageIpc };
