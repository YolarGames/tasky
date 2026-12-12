const { app, BrowserWindow, dialog, ipcMain, powerMonitor, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { log } = require('./activity-log');
const { TEMP_SUFFIX, toJson, withRetries, writeFileAtomically } = require('./file-writing');
const { preferences, savePreferences } = require('./preferences');
const { applyChange } = require('../src/task-changes.js');
const { ISO_DATE_LENGTH } = require('../src/time-units.js');

const READ_RETRY_ATTEMPTS = 6;
const DAILY_BACKUPS_KEPT = 7;
const DATA_FILE_NAME = 'tasky.json';
const BACKUP_FILE_NAME = 'tasky.bak.json';
const BACKUPS_FOLDER_NAME = 'backups';
const DAILY_BACKUP_PREFIX = 'tasky-';
const UNFOCUSED_REFRESH_INTERVAL_MS = 60_000;

const getDataFolder = () => preferences.dataDir || app.getPath('userData');
const dataFolderPath = (fileName) => path.join(getDataFolder(), fileName);
const isTaskData = (data) => data && Array.isArray(data.categories) && Array.isArray(data.tasks);

let lastKnownData = null;
let backedUpThisSession = false;

function readTaskFile(file) {
  try {
    const data = withRetries(() => JSON.parse(fs.readFileSync(file, 'utf8')), 'read ' + path.basename(file), READ_RETRY_ATTEMPTS);
    return isTaskData(data) ? data : null;
  } catch { return null; }
}

function loadData() {
  const result = loadDataFrom(getDataFolder());
  if (result.status === 'ok') { backupOnce(result.data); lastKnownData = result.data; }
  if (result.status === 'empty' && preferences.dataDir) return { status: 'unavailable', dir: preferences.dataDir };
  return result;
}

function loadDataFrom(folder) {
  const dataFile = path.join(folder, DATA_FILE_NAME);
  const candidates = [dataFile, dataFile + TEMP_SUFFIX, path.join(folder, BACKUP_FILE_NAME)];
  const existingCandidates = candidates.filter((candidate) => fs.existsSync(candidate));
  if (!existingCandidates.length) { log('load: no data yet (first run)'); return { status: 'empty' }; }
  for (const candidate of existingCandidates) {
    const data = readTaskFile(candidate);
    if (!data) continue;
    if (candidate !== dataFile) log('load: recovered from', path.basename(candidate));
    return { status: 'ok', data };
  }
  log('load: data file exists but could not be read');
  return { status: 'error' };
}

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

function readDataFile(dataFile) {
  if (!fs.existsSync(dataFile)) { log('read: tasks file not found'); return { status: 'unavailable', dir: getDataFolder() }; }
  const data = readTaskFile(dataFile);
  if (data) return { status: 'ok', data };
  log('read: tasks file could not be read');
  return { status: 'error' };
}

function applyChangesToFile(changes) {
  const dataFile = dataFolderPath(DATA_FILE_NAME);
  const current = readDataFile(dataFile);
  if (current.status !== 'ok') return current;
  for (const change of changes) applyChange(current.data, change);
  if (changes.length) {
    try { writeFileAtomically(dataFile, toJson(current.data)); } catch { return { status: 'error' }; }
  }
  lastKnownData = current.data;
  return current;
}

function createDataFile(data) {
  const existing = loadData();
  if (existing.status !== 'empty') return existing;
  if (!isTaskData(data)) { log('create: rejected invalid data'); return { status: 'error' }; }
  try { writeFileAtomically(dataFolderPath(DATA_FILE_NAME), toJson(data)); } catch { return { status: 'error' }; }
  lastKnownData = data;
  return { status: 'ok', data };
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
    if (!lastKnownData) {
      await dialog.showMessageBox(parentWindow, { type: 'error', title: 'tasky', message: 'That folder has no tasks.', detail: `Your tasks haven't loaded yet, so there is nothing to copy into ${folder}.\n\nPick a folder that has a tasky.json.` });
      return { status: 'error' };
    }
    try { writeFileAtomically(path.join(folder, DATA_FILE_NAME), toJson(lastKnownData)); } catch (error) {
      await dialog.showMessageBox(parentWindow, { type: 'error', title: 'tasky', message: 'Couldn’t save tasks in that folder.', detail: `${error.message}\n\nYour tasks are still saved in ${getDataFolder()}` });
      return { status: 'error' };
    }
  }
  preferences.dataDir = folder;
  savePreferences();
  log('data folder:', folder, found.status === 'ok' ? '(loaded existing tasks)' : '(copied current tasks)');
  if (found.status === 'ok') lastKnownData = found.data;
  backedUpThisSession = false;
  backupOnce(lastKnownData);
  return found.status === 'ok' ? { status: 'loaded', dir: folder, data: found.data } : { status: 'copied', dir: folder };
}

function requestTaskRefreshes(window) {
  const requestRefresh = () => window.webContents.send('data:refresh-requested');
  window.on('focus', requestRefresh);
  powerMonitor.on('resume', requestRefresh);
  setInterval(() => { if (preferences.dataDir && !window.isFocused()) requestRefresh(); }, UNFOCUSED_REFRESH_INTERVAL_MS);
}

function registerTaskStorageIpc() {
  ipcMain.handle('data:load', () => loadData());
  ipcMain.handle('data:create', (_event, data) => createDataFile(data));
  ipcMain.handle('data:apply-changes', (_event, changes) => applyChangesToFile(changes));
  ipcMain.on('data:apply-changes-sync', (event, changes) => { event.returnValue = applyChangesToFile(changes); });
  ipcMain.handle('data:change-folder', (event) => changeDataFolder(BrowserWindow.fromWebContents(event.sender)));
  ipcMain.on('app:open-data', () => shell.openPath(getDataFolder()));
}

module.exports = { registerTaskStorageIpc, requestTaskRefreshes };
