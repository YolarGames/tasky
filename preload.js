const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tasky', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.send('data:save', data),
  saveSync: (data) => ipcRenderer.sendSync('data:save-sync', data),
  changeDataFolder: () => ipcRenderer.invoke('data:change-folder'),
  onChangeFolderRequested: (fn) => ipcRenderer.on('data:change-folder-requested', () => fn()),

  expandSide: () => ipcRenderer.invoke('win:expand-side'),
  setExpanded: (on) => ipcRenderer.invoke('win:set-expanded', on),
  setMini: (on) => ipcRenderer.invoke('win:set-mini', on),
  setMinHeight: (h) => ipcRenderer.send('win:set-min-height', h),
  resizeStart: () => ipcRenderer.send('win:resize-start'),
  resizeEnd: () => ipcRenderer.send('win:resize-end'),
  hide: () => ipcRenderer.send('win:hide'),
  togglePin: () => ipcRenderer.invoke('win:toggle-pin'),
  getPin: () => ipcRenderer.invoke('win:get-pin'),
  onPinChanged: (fn) => ipcRenderer.on('pinned-changed', (_e, v) => fn(v)),

  getAutoStart: () => ipcRenderer.invoke('app:get-autostart'),
  setAutoStart: (on) => ipcRenderer.invoke('app:set-autostart', on),
  quit: () => ipcRenderer.send('app:quit'),
  openData: () => ipcRenderer.send('app:open-data'),
  systemLocale: ipcRenderer.sendSync('app:get-system-locale'),
});
