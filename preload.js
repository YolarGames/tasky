const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tasky', {
  load: () => ipcRenderer.invoke('data:load'),
  createData: (data) => ipcRenderer.invoke('data:create', data),
  applyChanges: (changes) => ipcRenderer.invoke('data:apply-changes', changes),
  applyChangesSync: (changes) => ipcRenderer.sendSync('data:apply-changes-sync', changes),
  onRefreshRequested: (listener) => ipcRenderer.on('data:refresh-requested', () => listener()),
  changeDataFolder: () => ipcRenderer.invoke('data:change-folder'),
  loadSettings: () => ipcRenderer.sendSync('settings:load'),
  saveSettings: (settings) => ipcRenderer.send('settings:save', settings),
  onChangeFolderRequested: (listener) => ipcRenderer.on('data:change-folder-requested', () => listener()),
  setReminders: (reminders) => ipcRenderer.send('reminders:set', reminders),
  onReminderClicked: (listener) => ipcRenderer.on('reminders:task-clicked', (_event, taskId) => listener(taskId)),

  getExpandSide: () => ipcRenderer.invoke('win:expand-side'),
  setExpanded: (expanded) => ipcRenderer.invoke('win:set-expanded', expanded),
  setMini: (mini) => ipcRenderer.invoke('win:set-mini', mini),
  setMinHeight: (height) => ipcRenderer.send('win:set-min-height', height),
  startResize: () => ipcRenderer.send('win:resize-start'),
  endResize: () => ipcRenderer.send('win:resize-end'),
  hide: () => ipcRenderer.send('win:hide'),
  togglePin: () => ipcRenderer.invoke('win:toggle-pin'),
  isPinned: () => ipcRenderer.invoke('win:get-pin'),
  onPinChanged: (listener) => ipcRenderer.on('pinned-changed', (_event, pinned) => listener(pinned)),

  getAutoStart: () => ipcRenderer.invoke('app:get-autostart'),
  setAutoStart: (enabled) => ipcRenderer.invoke('app:set-autostart', enabled),
  quit: () => ipcRenderer.send('app:quit'),
  openDataFolder: () => ipcRenderer.send('app:open-data'),
  systemLocale: ipcRenderer.sendSync('app:get-system-locale'),
});
