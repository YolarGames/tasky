const { ipcMain, shell } = require('electron');

const OPENABLE_LINK_PROTOCOLS = ['http:', 'https:', 'mailto:'];

function openExternalLink(url) {
  const { protocol } = new URL(url);
  if (!OPENABLE_LINK_PROTOCOLS.includes(protocol)) throw new Error(`Refusing to open a ${protocol} link: ${url}`);
  return shell.openExternal(url);
}

function registerExternalLinksIpc() {
  ipcMain.handle('app:open-link', (_event, url) => openExternalLink(url));
}

module.exports = { registerExternalLinksIpc };
