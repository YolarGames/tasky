const fs = require('fs');
const { userDataPath } = require('./user-data-folder');
const { toJson, writeFileAtomically } = require('./file-writing');

const PREFERENCES_FILE = userDataPath('window.json');

function readPreferences() {
  try { return JSON.parse(fs.readFileSync(PREFERENCES_FILE, 'utf8')); } catch { return {}; }
}

const preferences = readPreferences();
const savePreferences = () => writeFileAtomically(PREFERENCES_FILE, toJson(preferences));

module.exports = { preferences, savePreferences };
