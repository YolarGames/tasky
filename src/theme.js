import { saveSettings, settings } from './machine-settings.js';

const THEMES = [{ name: 'light', icon: '☀️' }, { name: 'dark', icon: '🌙' }];
const systemDarkThemeQuery = matchMedia('(prefers-color-scheme: dark)');
const getCurrentTheme = () => settings.theme ?? (systemDarkThemeQuery.matches ? 'dark' : 'light');

export function applyTheme() { document.documentElement.dataset.theme = getCurrentTheme(); }

function setTheme(theme) {
  settings.theme = theme;
  saveSettings();
  applyTheme();
}

export function createThemeMenuRow() {
  const row = document.createElement('div');
  row.className = 'menu-item menu-switch-row';
  row.innerHTML = `<span class="menu-item-icon">🎨</span><span>Theme</span>
    <span class="theme-switch">${THEMES.map((theme) => `<button data-theme-option="${theme.name}">${theme.icon}</button>`).join('')}</span>`;
  const paint = () => row.querySelectorAll('[data-theme-option]').forEach((button) => button.classList.toggle('on', button.dataset.themeOption === getCurrentTheme()));
  row.querySelectorAll('[data-theme-option]').forEach((button) => button.onclick = () => { setTheme(button.dataset.themeOption); paint(); });
  paint();
  return row;
}

export function initTheme() {
  systemDarkThemeQuery.addEventListener('change', applyTheme);
  applyTheme();
}
