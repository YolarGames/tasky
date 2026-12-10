const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, globalShortcut, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const COLLAPSED_W = 400;
const EXPANDED_W = 780;
const MINI_H = 78;
const MARGIN = 16;
const SHADOW_GUTTER = 10;
const DEFAULT_HEIGHT = 860;
const OFFSCREEN_TOLERANCE = 50;
const WINDOW_ICON_SIZE = 256;
const TRAY_ICON_SIZE = 32;
const RESIZE_FOLLOW_INTERVAL_MS = 16;
const BRIDGE_RELOAD_ATTEMPTS = 5;
const BRIDGE_RELOAD_BACKOFF_MS = 400;

const LOG_MAX_BYTES = 256 * 1024;
const FILE_RETRY_ATTEMPTS = 8;
const READ_RETRY_ATTEMPTS = 6;
const RENAME_RETRY_ATTEMPTS = 5;
const FILE_RETRY_BACKOFF_MS = 120;
const JSON_INDENT = 2;
const ISO_DATE_LENGTH = 10;
const DAILY_BACKUPS_KEPT = 7;

let win = null;
let tray = null;
let expanded = false;
let expandSide = 'right';
let mini = false;
let fullHeight = DEFAULT_HEIGHT;
let minHeight = 0;
let resizeDrag = null;

const userFile = (name) => path.join(app.getPath('userData'), name);
const dataDir = () => prefs.dataDir || app.getPath('userData');
const dataFile = (name) => path.join(dataDir(), name);
const DATA = 'tasky.json';
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT)), 0, 0, ms);

function log(...args) {
  const line = `[${new Date().toISOString()}] ${args.join(' ')}\n`;
  try {
    const f = userFile('tasky.log');
    if (fs.existsSync(f) && fs.statSync(f).size > LOG_MAX_BYTES) fs.renameSync(f, f + '.old');
    fs.appendFileSync(f, line);
  } catch {}
}

function retry(fn, label, tries = FILE_RETRY_ATTEMPTS) {
  for (let i = 1; ; i++) {
    try { return fn(); } catch (err) {
      if (i >= tries) { log(label, 'FAILED:', err.code || '', err.message); throw err; }
      sleep(FILE_RETRY_BACKOFF_MS * i);
    }
  }
}

function readJSON(name, fallback) {
  try { return JSON.parse(fs.readFileSync(userFile(name), 'utf8')); } catch { return fallback; }
}

function writeFileSafe(file, text) {
  retry(() => fs.writeFileSync(file + '.tmp', text), 'write tmp ' + path.basename(file));
  try {
    retry(() => fs.renameSync(file + '.tmp', file), 'rename ' + path.basename(file), RENAME_RETRY_ATTEMPTS);
  } catch {
    retry(() => fs.writeFileSync(file, text), 'direct write ' + path.basename(file));
    try { fs.unlinkSync(file + '.tmp'); } catch {}
  }
}
function writeJSON(name, data) {
  writeFileSafe(userFile(name), JSON.stringify(data, null, JSON_INDENT));
}

function loadData() {
  const res = loadDataFrom(dataDir());
  if (res.status === 'ok') backupOnce(res.data);
  if (res.status === 'empty' && prefs.dataDir) return { status: 'unavailable', dir: prefs.dataDir };
  return res;
}

function loadDataFrom(dir) {
  const file = path.join(dir, DATA);
  const candidates = [file, file + '.tmp', path.join(dir, 'tasky.bak.json')];
  if (!candidates.some((f) => fs.existsSync(f))) { log('load: no data yet (first run)'); return { status: 'empty' }; }
  for (const f of candidates) {
    if (!fs.existsSync(f)) continue;
    try {
      const data = retry(() => JSON.parse(fs.readFileSync(f, 'utf8')), 'read ' + path.basename(f), READ_RETRY_ATTEMPTS);
      if (data && Array.isArray(data.categories) && Array.isArray(data.tasks)) {
        if (f !== file) log('load: recovered from', path.basename(f));
        return { status: 'ok', data };
      }
    } catch {}
  }
  log('load: data file exists but could not be read');
  return { status: 'error' };
}

let backedUp = false;
function backupOnce(data) {
  if (backedUp) return;
  backedUp = true;
  try {
    const text = JSON.stringify(data, null, JSON_INDENT);
    writeFileSafe(dataFile('tasky.bak.json'), text);
    const dir = dataFile('backups');
    fs.mkdirSync(dir, { recursive: true });
    const day = new Date().toISOString().slice(0, ISO_DATE_LENGTH);
    fs.writeFileSync(path.join(dir, `tasky-${day}.json`), text);
    fs.readdirSync(dir).filter((n) => n.startsWith('tasky-')).sort().slice(0, -DAILY_BACKUPS_KEPT)
      .forEach((n) => fs.unlinkSync(path.join(dir, n)));
  } catch (err) { log('backup failed:', err.message); }
}

let lastData = null;
function saveData(data) {
  if (!data || !Array.isArray(data.categories) || !Array.isArray(data.tasks)) { log('save: rejected invalid data'); return false; }
  lastData = data;
  try { writeFileSafe(dataFile(DATA), JSON.stringify(data, null, JSON_INDENT)); return true; } catch { return false; }
}

let prefs = readJSON('window.json', {});
const savePrefs = () => writeJSON('window.json', prefs);
if (!prefs.v2) { prefs.pinned = false; prefs.v2 = true; app.whenReady().then(savePrefs); }

function loginOpts() {
  return app.isPackaged ? {} : { path: process.execPath, args: [path.resolve(__dirname)] };
}
function getAutoStart() {
  return app.getLoginItemSettings(loginOpts()).openAtLogin;
}
function setAutoStart(on) {
  app.setLoginItemSettings({ ...loginOpts(), openAtLogin: on });
  prefs.autoStart = on;
  prefs.autoStartExe = process.execPath;
  savePrefs();
  buildTrayMenu();
}

function appIcon(size) {
  return nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: size, height: size, quality: 'best' });
}

function workAreaFor(bounds) {
  return screen.getDisplayMatching(bounds).workArea;
}

function createWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  fullHeight = prefs.height ? Math.min(prefs.height, wa.height) : Math.min(DEFAULT_HEIGHT, wa.height - MARGIN * 2);

  let x = wa.x + wa.width - COLLAPSED_W - MARGIN + SHADOW_GUTTER;
  let y = wa.y + MARGIN;
  if (prefs.bounds) {
    const onScreen = screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return prefs.bounds.x >= a.x - OFFSCREEN_TOLERANCE && prefs.bounds.x < a.x + a.width - OFFSCREEN_TOLERANCE &&
             prefs.bounds.y >= a.y - OFFSCREEN_TOLERANCE && prefs.bounds.y < a.y + a.height - OFFSCREEN_TOLERANCE;
    });
    if (onScreen) ({ x, y } = prefs.bounds);
    const a = screen.getDisplayMatching({ x, y, width: COLLAPSED_W, height: fullHeight }).workArea;
    y = Math.max(a.y, Math.min(y, a.y + a.height - fullHeight));
  }

  win = new BrowserWindow({
    x, y,
    width: COLLAPSED_W,
    height: fullHeight,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: !!prefs.pinned,
    show: false,
    icon: appIcon(WINDOW_ICON_SIZE),
    title: 'tasky',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadFile(path.join(__dirname, 'src', 'index.html'));
  win.once('ready-to-show', () => win.show());

  let reloads = 0;
  win.webContents.on('preload-error', (_e, p, err) => log('preload error:', p, err && err.message));
  win.webContents.on('render-process-gone', (_e, d) => { log('renderer gone:', d.reason); if (!app.isQuitting) win.reload(); });
  win.webContents.on('did-finish-load', async () => {
    const ok = await win.webContents.executeJavaScript('!!window.tasky').catch(() => false);
    if (!ok) {
      log('bridge missing after load, reload #' + (reloads + 1));
      if (reloads++ < BRIDGE_RELOAD_ATTEMPTS) setTimeout(() => win.reload(), BRIDGE_RELOAD_BACKOFF_MS * reloads);
    }
  });
  win.on('session-end', () => { log('windows session ending'); if (lastData) saveData(lastData); });

  win.on('moved', rememberPosition);

  win.on('close', (e) => {
    if (!app.isQuitting) { e.preventDefault(); win.hide(); }
  });
}

function rememberPosition() {
  const b = win.getBounds();
  const cx = expanded && expandSide === 'left' ? b.x + (EXPANDED_W - COLLAPSED_W) : b.x;
  prefs.bounds = { x: cx, y: b.y };
  savePrefs();
}

function setBounds(b) {
  win.setResizable(true);
  win.setBounds(b);
  win.setResizable(false);
}

function toggleShow() {
  if (!win) return;
  if (win.isVisible() && win.isFocused()) win.hide();
  else { win.show(); win.focus(); }
}

function buildTrayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show tasky', click: () => { win.show(); win.focus(); } },
    { label: 'Hide', click: () => win.hide() },
    { type: 'separator' },
    { label: 'Start with Windows', type: 'checkbox', checked: getAutoStart(), click: (m) => setAutoStart(m.checked) },
    { label: 'Always on top', type: 'checkbox', checked: !!prefs.pinned, click: (m) => setPinned(m.checked) },
    { label: 'Change tasks folder…', click: () => { win.show(); win.focus(); win.webContents.send('data:change-folder-requested'); } },
    { label: 'Reset position', click: resetPosition },
    { type: 'separator' },
    { label: 'Quit', click: () => { app.isQuitting = true; app.quit(); } },
  ]));
}

async function changeDataFolder() {
  const pick = await dialog.showOpenDialog(win, { title: 'Choose tasks folder', defaultPath: dataDir(), properties: ['openDirectory', 'createDirectory'] });
  if (pick.canceled) return { status: 'canceled' };
  const dir = pick.filePaths[0];
  const found = loadDataFrom(dir);
  if (found.status === 'error') {
    await dialog.showMessageBox(win, { type: 'error', title: 'tasky', message: 'Couldn’t read the tasks in that folder.', detail: `${path.join(dir, DATA)} is damaged or isn’t a tasky file.\n\nYour tasks are still saved in ${dataDir()}` });
    return { status: 'error' };
  }
  if (found.status === 'empty') {
    if (!lastData) {
      await dialog.showMessageBox(win, { type: 'error', title: 'tasky', message: 'That folder has no tasks.', detail: `Your tasks haven't loaded yet, so there is nothing to copy into ${dir}.\n\nPick a folder that has a tasky.json.` });
      return { status: 'error' };
    }
    try { writeFileSafe(path.join(dir, DATA), JSON.stringify(lastData, null, JSON_INDENT)); } catch (err) {
      await dialog.showMessageBox(win, { type: 'error', title: 'tasky', message: 'Couldn’t save tasks in that folder.', detail: `${err.message}\n\nYour tasks are still saved in ${dataDir()}` });
      return { status: 'error' };
    }
  }
  prefs.dataDir = dir;
  savePrefs();
  log('data folder:', dir, found.status === 'ok' ? '(loaded existing tasks)' : '(copied current tasks)');
  if (found.status === 'ok') lastData = found.data;
  backedUp = false;
  backupOnce(lastData);
  return found.status === 'ok' ? { status: 'loaded', dir, data: found.data } : { status: 'copied', dir };
}

function setPinned(on) {
  prefs.pinned = on;
  savePrefs();
  win.setAlwaysOnTop(on);
  win.webContents.send('pinned-changed', on);
  buildTrayMenu();
}

function resetPosition() {
  const wa = screen.getPrimaryDisplay().workArea;
  const w = win.getBounds().width;
  setBounds({ x: wa.x + wa.width - w - MARGIN + SHADOW_GUTTER, y: wa.y + MARGIN, width: w, height: win.getBounds().height });
  expandSide = 'left';
  win.emit('moved');
  win.show();
}

ipcMain.handle('data:load', () => loadData());
ipcMain.on('data:save', (_e, data) => saveData(data));
ipcMain.on('data:save-sync', (e, data) => { e.returnValue = saveData(data); });
ipcMain.handle('data:change-folder', () => changeDataFolder());
ipcMain.on('app:open-data', () => shell.openPath(dataDir()));

ipcMain.handle('win:expand-side', () => {
  const b = win.getBounds();
  const wa = workAreaFor(b);
  return b.x + EXPANDED_W <= wa.x + wa.width ? 'right' : 'left';
});

ipcMain.handle('win:set-expanded', (_e, on) => {
  const b = win.getBounds();
  if (on && !expanded) {
    const wa = workAreaFor(b);
    expandSide = b.x + EXPANDED_W <= wa.x + wa.width ? 'right' : 'left';
    expanded = true;
    const x = expandSide === 'left' ? b.x - (EXPANDED_W - COLLAPSED_W) : b.x;
    setBounds({ x, y: b.y, width: EXPANDED_W, height: b.height });
  } else if (!on && expanded) {
    expanded = false;
    const x = expandSide === 'left' ? b.x + (EXPANDED_W - COLLAPSED_W) : b.x;
    setBounds({ x, y: b.y, width: COLLAPSED_W, height: b.height });
  }
  return expandSide;
});

ipcMain.handle('win:set-mini', (_e, on) => {
  mini = on;
  const b = win.getBounds();
  let y = b.y;
  if (!on) {
    const wa = workAreaFor(b);
    y = Math.max(wa.y, Math.min(y, wa.y + wa.height - fullHeight));
  }
  setBounds({ x: b.x, y, width: b.width, height: on ? MINI_H : fullHeight });
  return mini;
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));

ipcMain.on('win:set-min-height', (_e, h) => {
  minHeight = h;
  fullHeight = Math.max(fullHeight, minHeight);
  const b = win.getBounds();
  if (!mini && b.height < minHeight) setBounds({ ...b, height: minHeight });
});

function followResizeDrag() {
  const { start, startCursorY, wa } = resizeDrag;
  const dy = screen.getCursorScreenPoint().y - startCursorY;
  const height = clamp(start.height + dy, minHeight, wa.y + wa.height - start.y);
  if (win.getBounds().height !== height) setBounds({ ...start, height });
}

ipcMain.on('win:resize-start', () => {
  const start = win.getBounds();
  resizeDrag = { start, startCursorY: screen.getCursorScreenPoint().y, wa: workAreaFor(start) };
  resizeDrag.timer = setInterval(followResizeDrag, RESIZE_FOLLOW_INTERVAL_MS);
});

ipcMain.on('win:resize-end', () => {
  clearInterval(resizeDrag.timer);
  resizeDrag = null;
  fullHeight = win.getBounds().height;
  prefs.height = fullHeight;
  savePrefs();
});

ipcMain.on('win:hide', () => win.hide());
ipcMain.handle('win:toggle-pin', () => { setPinned(!prefs.pinned); return prefs.pinned; });
ipcMain.handle('win:get-pin', () => !!prefs.pinned);
ipcMain.handle('app:get-autostart', () => getAutoStart());
ipcMain.handle('app:set-autostart', (_e, on) => { setAutoStart(on); return getAutoStart(); });
ipcMain.on('app:get-system-locale', (e) => { e.returnValue = app.getSystemLocale(); });
ipcMain.on('app:quit', () => { app.isQuitting = true; app.quit(); });

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.tasky.widget');

    log('start', app.getVersion(), app.isPackaged ? 'installed' : 'dev', process.execPath);

    if (!prefs.autoStartInit) {
      prefs.autoStartInit = true;
      setAutoStart(true);
    } else if (prefs.autoStart !== false && prefs.autoStartExe !== process.execPath && app.isPackaged) {
      setAutoStart(true);
    }

    createWindow();

    tray = new Tray(appIcon(TRAY_ICON_SIZE));
    tray.setToolTip('tasky');
    tray.on('click', toggleShow);
    buildTrayMenu();

    globalShortcut.register('Alt+Shift+T', toggleShow);
  });

  app.on('before-quit', () => { app.isQuitting = true; if (lastData) saveData(lastData); });
  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', (e) => e.preventDefault());
}
