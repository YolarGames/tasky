import { wait } from './animation-timing.js';
import { initCategoryTabs, renderTabs } from './category-tabs.js';
import { initDailyScenes, renderScene } from './daily-scenes.js';
import { api } from './desktop-bridge.js';
import { select } from './element-helpers.js';
import { renderGreeting } from './greeting.js';
import { escapeHtml } from './html-escaping.js';
import { closeMenu, initPopupMenu, showMenu } from './popup-menu.js';
import { renderProgressSummary } from './progress-summary.js';
import { initSubtaskList } from './subtask-list.js';
import { clearCompleted, focusAddTaskInput, initAddTaskForm } from './task-actions.js';
import { closeDetail, initTaskDetailPanel, openTaskId, renderCreated, renderDateTime } from './task-detail-panel.js';
import { initTaskListView, renderTaskList } from './task-list-view.js';
import { adoptData, createSampleData, enableSaving, saveNow, scheduleSave, state } from './task-store.js';
import { applyTheme, createThemeMenuRow, initTheme } from './theme.js';
import { showToast } from './toast.js';
import { initWindowControls, renderDailyProgress } from './window-controls.js';

const CLOCK_REFRESH_MS = 60_000;
const LOAD_ATTEMPTS = 6;
const LOAD_RETRY_BACKOFF_MS = 500;
const FOLDER_WAIT_MS = 120_000;
const FOLDER_POLL_MS = 2_000;

function toggleDailyProgress() {
  state.showDailyProgress = !state.showDailyProgress;
  scheduleSave();
  renderDailyProgress();
}

function toggle24HourTime() {
  state.use24HourTime = !state.use24HourTime;
  scheduleSave();
  renderTaskList();
  if (openTaskId) { renderDateTime(); renderCreated(); }
}

select('#menuButton').onclick = async (event) => {
  const button = event.currentTarget;
  const autoStartEnabled = await api.getAutoStart();
  const toggleAutoStart = async () => {
    const enabled = await api.setAutoStart(!autoStartEnabled);
    showToast(enabled ? 'tasky will open when you start your laptop' : 'Won’t open at startup');
  };
  showMenu(button, [
    { icon: '🚀', label: 'Start with Windows', checked: autoStartEnabled, onClick: toggleAutoStart },
    ...(state ? [{ icon: '☀️', label: 'Show daily progress', checked: state.showDailyProgress, onClick: toggleDailyProgress }] : []),
    ...(state ? [{ icon: '🕔', label: '24-hour time', checked: state.use24HourTime, onClick: toggle24HourTime }] : []),
    ...(state ? [{ custom: createThemeMenuRow }] : []),
    { separator: true },
    { icon: '🧹', label: 'Clear completed in this list', onClick: clearCompleted },
    { icon: '🗂️', label: 'Change tasks folder…', onClick: changeTasksFolder },
    { icon: '📁', label: 'Open data & backups folder', onClick: () => api.openDataFolder() },
    { separator: true },
    { label: 'Quick add tips', header: true },
    { icon: '⏰', label: '“Gym 6pm” sets a time', onClick: focusAddTaskInput },
    { icon: '🚩', label: '“Pay rent !high” sets priority', onClick: focusAddTaskInput },
    { separator: true },
    { icon: '👋', label: 'Quit tasky', danger: true, onClick: () => api.quit() },
  ]);
};

async function changeTasksFolder() {
  saveNow();
  const result = await api.changeDataFolder();
  if (result.status === 'canceled' || result.status === 'error') return;
  const folderName = result.dir.split(/[\\/]/).filter(Boolean).pop();
  if (result.status === 'loaded') {
    if (openTaskId) await closeDetail();
    startWithData(result.data);
    showToast(`📁 Loaded tasks from “${folderName}”`);
  } else {
    showToast(`📁 Tasks are now saved in “${folderName}”`);
  }
}
api.onChangeFolderRequested(changeTasksFolder);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (select('#menuLayer').children.length) return closeMenu();
    if (openTaskId) return closeDetail();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') { event.preventDefault(); focusAddTaskInput(); }
});

function renderAll() {
  applyTheme();
  renderGreeting();
  renderDailyProgress();
  renderScene();
  renderTabs();
  renderTaskList();
  renderProgressSummary();
}

let hasStarted = false;
function startWithData(data) {
  clearInterval(folderWaitTimer);
  adoptData(data);
  enableSaving();
  if (!hasStarted) {
    hasStarted = true;
    select('#brand').insertAdjacentHTML('beforeend', '<span class="mini-count" id="miniCount"></span>');
    setInterval(() => { renderGreeting(); renderScene(); }, CLOCK_REFRESH_MS);
  }
  scheduleSave();
  renderAll();
}

function showLoadError() {
  select('#taskList').innerHTML = `<li class="empty"><span class="empty-icon">🫣</span>Couldn't open your tasks.<br/>They're safe — restart tasky to try again.</li>`;
}

function showFolderState(html, actions) {
  const list = select('#taskList');
  list.innerHTML = `<li class="empty">${html}<div class="empty-actions">${actions.map((action, actionIndex) => `<button data-action-index="${actionIndex}">${action.label}</button>`).join('')}</div></li>`;
  list.querySelectorAll('.empty-actions button').forEach((button) => { button.onclick = actions[button.dataset.actionIndex].onClick; });
}

let folderWaitTimer = null;
function waitForFolder(folder) {
  const changeFolderAction = { label: 'Change tasks folder…', onClick: changeTasksFolder };
  showFolderState('<span class="empty-icon">⏳</span>Loading your tasks...', [changeFolderAction]);
  const deadline = Date.now() + FOLDER_WAIT_MS;
  clearInterval(folderWaitTimer);
  folderWaitTimer = setInterval(async () => {
    const result = await api.load();
    if (result.status === 'ok') return startWithData(result.data);
    if (result.status === 'error') { clearInterval(folderWaitTimer); return showLoadError(); }
    if (Date.now() < deadline) return;
    clearInterval(folderWaitTimer);
    showFolderState(`<span class="empty-icon">🫣</span>Couldn't find your tasks folder<br/>${escapeHtml(folder)}`, [
      { label: 'Try again', onClick: () => waitForFolder(folder) },
      changeFolderAction,
    ]);
  }, FOLDER_POLL_MS);
}

(async function init() {
  initTheme();
  if (!api) return;
  window.addEventListener('beforeunload', saveNow);
  initPopupMenu();
  initDailyScenes();
  initTaskListView();
  initAddTaskForm();
  initCategoryTabs();
  initSubtaskList();
  initTaskDetailPanel();
  await initWindowControls();
  let result = { status: 'error' };
  for (let attempt = 0; attempt < LOAD_ATTEMPTS; attempt++) {
    result = await api.load().catch(() => ({ status: 'error' }));
    if (result.status !== 'error') break;
    await wait(LOAD_RETRY_BACKOFF_MS * (attempt + 1));
  }
  if (result.status === 'error') return showLoadError();
  if (result.status === 'unavailable') return waitForFolder(result.dir);
  startWithData(result.status === 'ok' ? result.data : createSampleData());
})();
