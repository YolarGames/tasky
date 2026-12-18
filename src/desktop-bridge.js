import { applyChange } from './task-changes.js';

const IN_APP = navigator.userAgent.includes('Electron');
const BROWSER_PREVIEW_STORAGE_KEY = 'tasky';
const BROWSER_PREVIEW_SETTINGS_KEY = 'tasky-settings';
const storePreviewData = (data) => localStorage.setItem(BROWSER_PREVIEW_STORAGE_KEY, JSON.stringify(data));
function applyChangesToPreviewData(changes) {
  const data = JSON.parse(localStorage.getItem(BROWSER_PREVIEW_STORAGE_KEY));
  changes.forEach((change) => applyChange(data, change));
  storePreviewData(data);
  return { status: 'ok', data };
}
export const api = window.tasky || (IN_APP ? null : {
  load: async () => {
    try {
      const data = JSON.parse(localStorage.getItem(BROWSER_PREVIEW_STORAGE_KEY));
      return data ? { status: 'ok', data } : { status: 'empty' };
    } catch { return { status: 'empty' }; }
  },
  createData: async (data) => { storePreviewData(data); return { status: 'ok', data }; },
  applyChanges: async (changes) => applyChangesToPreviewData(changes),
  applyChangesSync: (changes) => applyChangesToPreviewData(changes),
  onRefreshRequested: () => {},
  loadSettings: () => JSON.parse(localStorage.getItem(BROWSER_PREVIEW_SETTINGS_KEY)) ?? {},
  saveSettings: (settings) => localStorage.setItem(BROWSER_PREVIEW_SETTINGS_KEY, JSON.stringify(settings)),
  getExpandSide: async () => 'right',
  setExpanded: async () => {},
  setMini: async () => {},
  setMinHeight: () => {},
  startResize: () => {},
  endResize: () => {},
  hide: () => {},
  togglePin: async () => false,
  isPinned: async () => false,
  onPinChanged: () => {},
  getAutoStart: async () => false,
  setAutoStart: async (enabled) => enabled,
  getAutoUpdate: async () => true,
  setAutoUpdate: async () => {},
  getUpdate: async () => null,
  onUpdateFound: () => {},
  markUpdateSeen: async () => {},
  downloadUpdate: async () => false,
  installUpdate: async () => {},
  quit: () => {},
  openDataFolder: () => {},
  openLink: async (url) => { window.open(url, '_blank'); },
  systemLocale: navigator.language,
  changeDataFolder: async () => ({ status: 'canceled' }),
  onChangeFolderRequested: () => {},
  setReminders: () => {},
  onReminderClicked: () => {},
});
