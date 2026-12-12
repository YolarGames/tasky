const { app, Menu, Tray } = require('electron');
const { appIcon } = require('./app-icon');
const { getAutoStart, setAutoStart } = require('./auto-start');
const { preferences } = require('./preferences');
const { getMainWindow, resetPosition, setPinned, showAndFocus, toggleVisibility } = require('./widget-window');

const TRAY_ICON_SIZE = 32;

let tray = null;

function buildTrayMenu() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show tasky', click: showAndFocus },
    { label: 'Hide', click: () => getMainWindow().hide() },
    { type: 'separator' },
    { label: 'Start with Windows', type: 'checkbox', checked: getAutoStart(), click: (menuItem) => { setAutoStart(menuItem.checked); buildTrayMenu(); } },
    { label: 'Always on top', type: 'checkbox', checked: !!preferences.pinned, click: (menuItem) => { setPinned(menuItem.checked); buildTrayMenu(); } },
    { label: 'Change tasks folder…', click: () => { showAndFocus(); getMainWindow().webContents.send('data:change-folder-requested'); } },
    { label: 'Reset position', click: resetPosition },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

function createTray() {
  tray = new Tray(appIcon(TRAY_ICON_SIZE));
  tray.setToolTip('tasky');
  tray.on('click', toggleVisibility);
  buildTrayMenu();
}

module.exports = { buildTrayMenu, createTray };
