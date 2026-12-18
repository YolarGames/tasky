import { foundUpdate, markFoundUpdateSeen } from './app-update.js';
import { api } from './desktop-bridge.js';
import { select } from './element-helpers.js';
import { saveSettings, settings } from './machine-settings.js';
import { openPatchNotes } from './patch-notes-panel.js';
import { closeMenu, showMenu } from './popup-menu.js';
import { createSortingMenuRow } from './sorting-menu-row.js';
import { startWithData } from './startup.js';
import { focusAddTaskInput } from './task-actions.js';
import { closeDetail, openTaskId, renderCreated, renderDateTime, selectedTaskIds } from './task-detail-panel.js';
import { renderTaskList } from './task-list-view.js';
import { scheduleTaskReminders } from './task-reminders.js';
import { savePendingChangesNow, state } from './task-store.js';
import { createThemeMenuRow } from './theme.js';
import { showToast } from './toast.js';
import { renderDailyProgress } from './window-controls.js';

function toggleDailyProgress() {
  settings.showDailyProgress = !settings.showDailyProgress;
  saveSettings();
  renderDailyProgress();
}

function toggle24HourTime() {
  settings.use24HourTime = !settings.use24HourTime;
  saveSettings();
  renderTaskList();
  if (selectedTaskIds.length) renderDateTime();
  if (openTaskId) renderCreated();
  scheduleTaskReminders();
}

function toggleNotifications() {
  settings.showNotifications = !settings.showNotifications;
  saveSettings();
  scheduleTaskReminders();
}

function createNewVersionMenuRow() {
  const row = document.createElement('div');
  row.className = 'menu-item new-version-row';
  row.innerHTML = '<span class="menu-item-icon">🎁</span><span>New version</span><button class="new-version-update-button">Update</button>';
  row.querySelector('button').onclick = () => { closeMenu(); openPatchNotes(); };
  return row;
}

async function showSettingsMenu(event) {
  const button = event.currentTarget;
  markFoundUpdateSeen();
  const autoStartEnabled = await api.getAutoStart();
  const receivingUpdates = await api.getAutoUpdate();
  const toggleAutoStart = async () => {
    const enabled = await api.setAutoStart(!autoStartEnabled);
    showToast(enabled ? 'tasky will open when you start your laptop' : 'Won’t open at startup');
  };
  showMenu(button, [
    foundUpdate
      ? { custom: createNewVersionMenuRow }
      : { icon: '🔄', label: 'Receive updates', checked: receivingUpdates, onClick: () => api.setAutoUpdate(!receivingUpdates) },
    { icon: '🚀', label: 'Start with Windows', checked: autoStartEnabled, onClick: toggleAutoStart },
    ...(state ? [
      { icon: '☀️', label: 'Show daily progress', checked: settings.showDailyProgress, onClick: toggleDailyProgress },
      { icon: '🕔', label: '24-hour time', checked: settings.use24HourTime, onClick: toggle24HourTime },
      { icon: '🔔', label: 'Notifications', checked: settings.showNotifications, onClick: toggleNotifications },
      { custom: createThemeMenuRow },
      { separator: true },
      { label: 'Sorting', header: true },
      { custom: createSortingMenuRow },
    ] : []),
    { separator: true },
    { icon: '🗂️', label: 'Change tasks folder…', onClick: changeTasksFolder },
    { icon: '📁', label: 'Open data & backups folder', onClick: () => api.openDataFolder() },
    { separator: true },
    { label: 'Quick add tips', header: true },
    { icon: '⏰', label: '“Gym 6pm” sets a time', onClick: focusAddTaskInput },
    { icon: '🚩', label: '“Pay rent !high” sets priority', onClick: focusAddTaskInput },
    { separator: true },
    { icon: '👋', label: 'Quit tasky', danger: true, onClick: () => api.quit() },
  ]);
}

export async function changeTasksFolder() {
  savePendingChangesNow();
  const result = await api.changeDataFolder();
  if (result.status === 'canceled' || result.status === 'error') return;
  const folderName = result.dir.split(/[\\/]/).filter(Boolean).pop();
  if (result.status === 'loaded') {
    await closeDetail();
    startWithData(result.data);
    showToast(`📁 Loaded tasks from “${folderName}”`);
  } else {
    showToast(`📁 Tasks are now saved in “${folderName}”`);
  }
}

export function initSettingsMenu() {
  select('#menuButton').onclick = showSettingsMenu;
  api.onChangeFolderRequested(changeTasksFolder);
}
