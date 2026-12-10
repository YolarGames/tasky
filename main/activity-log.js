const fs = require('fs');
const { userDataPath } = require('./user-data-folder');

const LOG_MAX_BYTES = 256 * 1024;
const LOG_FILE_NAME = 'tasky.log';

function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.join(' ')}\n`;
  try {
    const logFile = userDataPath(LOG_FILE_NAME);
    if (fs.existsSync(logFile) && fs.statSync(logFile).size > LOG_MAX_BYTES) fs.renameSync(logFile, logFile + '.old');
    fs.appendFileSync(logFile, line);
  } catch {}
}

module.exports = { log };
