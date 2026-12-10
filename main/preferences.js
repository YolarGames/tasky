const { app } = require('electron');
const fs = require('fs');
const { userDataPath } = require('./user-data-folder');
const { toJson, writeFileAtomically } = require('./file-writing');

const PREFERENCES_FILE_NAME = 'window.json';

function readUserJson(fileName, fallback) {
  try { return JSON.parse(fs.readFileSync(userDataPath(fileName), 'utf8')); } catch { return fallback; }
}

function writeUserJson(fileName, data) {
  writeFileAtomically(userDataPath(fileName), toJson(data));
}

const preferences = readUserJson(PREFERENCES_FILE_NAME, {});
const savePreferences = () => writeUserJson(PREFERENCES_FILE_NAME, preferences);
if (!preferences.v2) { preferences.pinned = false; preferences.v2 = true; app.whenReady().then(savePreferences); }

module.exports = { preferences, savePreferences };
