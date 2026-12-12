import { togglePin } from './window-controls.js';

const IN_APP = navigator.userAgent.includes('Electron');
const BROWSER_PREVIEW_STORAGE_KEY = 'tasky';
const BROWSER_PREVIEW_SETTINGS_KEY = 'tasky-settings';
export const api = window.tasky || (IN_APP ? null : {
  load: async () => {
    try {
      const data = JSON.parse(localStorage.getItem(BROWSER_PREVIEW_STORAGE_KEY));
      return data ? { status: 'ok', data } : { status: 'empty' };
    } catch { return { status: 'empty' }; }
  },
  save: (data) => localStorage.setItem(BROWSER_PREVIEW_STORAGE_KEY, JSON.stringify(data)),
  loadSettings: () => JSON.parse(localStorage.getItem(BROWSER_PREVIEW_SETTINGS_KEY)) ?? {},
  saveSettings: (settings) => localStorage.setItem(BROWSER_PREVIEW_SETTINGS_KEY, JSON.stringify(settings)),
  getExpandSide: async () => 'right',
  setExpanded: async () => 'right',
  setMini: async (mini) => mini,
  setMinHeight: () => {},
  startResize: () => {},
  endResize: () => {},
  hide: () => {},
  togglePin: async () => false,
  isPinned: async () => false,
  onPinChanged: () => {},
  getAutoStart: async () => false,
  setAutoStart: async (enabled) => enabled,
  quit: () => {},
  openDataFolder: () => {},
  systemLocale: navigator.language,
  changeDataFolder: async () => ({ status: 'canceled' }),
  onChangeFolderRequested: () => {},
});
