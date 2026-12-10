const fs = require('fs');
const path = require('path');
const { log } = require('./activity-log');

const FILE_RETRY_ATTEMPTS = 8;
const RENAME_RETRY_ATTEMPTS = 5;
const FILE_RETRY_BACKOFF_MS = 120;
const JSON_INDENT = 2;
const TEMP_SUFFIX = '.tmp';

const blockFor = (milliseconds) => Atomics.wait(new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)), 0, 0, milliseconds);
const toJson = (data) => JSON.stringify(data, null, JSON_INDENT);

function withRetries(operation, label, attempts = FILE_RETRY_ATTEMPTS) {
  for (let attempt = 1; ; attempt++) {
    try { return operation(); } catch (error) {
      if (attempt >= attempts) { log(label, 'FAILED:', error.code || '', error.message); throw error; }
      blockFor(FILE_RETRY_BACKOFF_MS * attempt);
    }
  }
}

function writeFileAtomically(file, text) {
  const tempFile = file + TEMP_SUFFIX;
  withRetries(() => fs.writeFileSync(tempFile, text), 'write tmp ' + path.basename(file));
  try {
    withRetries(() => fs.renameSync(tempFile, file), 'rename ' + path.basename(file), RENAME_RETRY_ATTEMPTS);
  } catch {
    withRetries(() => fs.writeFileSync(file, text), 'direct write ' + path.basename(file));
    try { fs.unlinkSync(tempFile); } catch {}
  }
}

module.exports = { TEMP_SUFFIX, toJson, withRetries, writeFileAtomically };
