import { glideFromOffset } from './animation-timing.js';
import { clearTabDropIntoMarks } from './category-tabs.js';
import { formatDateForDisplay, formatTimeForDisplay, todayIsoDate } from './date-time-format.js';
import { select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';
import { ICONS } from './icons.js';
import { enableRowReordering } from './list-reordering.js';
import { saveSettings, settings } from './machine-settings.js';
import { clearCompleted, deleteTask, toggleTaskDone } from './task-actions.js';
import { closeDetail, openDetail, openTaskId } from './task-detail-panel.js';
import { priorityDotHtml, showStatusMenu, showTaskMenu } from './task-menus.js';
import { PRIORITIES, STATUSES, getCurrentCategoryTasks, getTask, isDone, priorityOf, recordChange, state } from './task-store.js';
import { refreshAfterChange } from './view-refresh.js';

export const getTaskRow = (id) => document.querySelector(`.task[data-id="${id}"]`);
export const EMPTY_LIST_HTML = `<li class="empty"><span class="empty-icon">🌱</span>Nothing here yet.<br/>Add your first task below.</li>`;
const STATUS_RANK = { progress: 0, todo: 1 };
const priorityRank = (task) => Object.keys(PRIORITIES).indexOf(priorityOf(task));
const ROW_GLIDE_MS = 420;
const ROW_LEAVE_MS = 260;
export function statusPillHtml(status, extraClass = '') {
  return `<button class="status-pill status-${status} ${extraClass}"><span class="status-dot"></span>${STATUSES[status].label}</button>`;
}
function taskRowHtml(task, rowIndex, skipEnterAnimation = false) {
  const completedSubtasks = task.subtasks.filter((subtask) => subtask.done).length;
  const metaItems = [];
  const priority = priorityOf(task);
  if (priority !== 'none') metaItems.push(`<span class="meta-item">${priorityDotHtml(priority)}${PRIORITIES[priority].label}</span>`);
  if (task.subtasks.length) metaItems.push(`<span class="meta-item">${ICONS.subtasks}${completedSubtasks}/${task.subtasks.length}</span>`);
  if (task.notes || task.description) metaItems.push(`<span class="meta-item">${ICONS.notes}</span>`);
  const shownDate = task.date && task.date !== todayIsoDate() ? formatDateForDisplay(task.date) : '';
  const when = [shownDate, formatTimeForDisplay(task.time)].filter(Boolean).join(', ');
  if (when) metaItems.push(`<span class="meta-item">${escapeHtml(when)}</span>`);
  return `
    <li class="task ${isDone(task) ? 'done' : ''} ${task.id === openTaskId ? 'selected' : ''} ${skipEnterAnimation ? 'no-enter-animation' : ''}" data-id="${task.id}" draggable="true" style="--row-index:${rowIndex}">
      <button class="checkbox" title="Complete">${ICONS.check}</button>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">${metaItems.join('')}</div>
      </div>
      ${statusPillHtml(task.status)}
      <button class="delete-button" title="Delete">${ICONS.close}</button>
    </li>`;
}
function sortOpenTasks(tasks) {
  return tasks
    .filter((task) => !isDone(task))
    .map((task, addedOrder) => [task, addedOrder])
    .sort(([first, firstOrder], [second, secondOrder]) =>
      STATUS_RANK[first.status] - STATUS_RANK[second.status] ||
      priorityRank(first) - priorityRank(second) ||
      firstOrder - secondOrder)
    .map(([task]) => task);
}
function measureRowTops() {
  const rowTops = new Map();
  document.querySelectorAll('#taskList .task').forEach((row) => rowTops.set(row.dataset.id, row.getBoundingClientRect().top));
  return rowTops;
}
function glideRowsFrom(previousRowTops) {
  document.querySelectorAll('#taskList .task').forEach((row) => {
    const previousTop = previousRowTops.get(row.dataset.id);
    if (previousTop == null) { row.classList.remove('no-enter-animation'); return; }
    const offsetY = previousTop - row.getBoundingClientRect().top;
    glideFromOffset(row, 'Y', offsetY, ROW_GLIDE_MS);
  });
}
export function renderTaskList({ animate = false } = {}) {
  const list = select('#taskList');
  const categoryTasks = getCurrentCategoryTasks();
  if (!categoryTasks.length) {
    list.innerHTML = EMPTY_LIST_HTML;
    return;
  }
  const previousRowTops = animate ? measureRowTops() : null;
  const openTasks = sortOpenTasks(categoryTasks);
  const completedTasks = categoryTasks.filter(isDone).sort((first, second) => (second.doneAt || 0) - (first.doneAt || 0));

  const openRowsHtml = openTasks.length
    ? openTasks.map((task, rowIndex) => taskRowHtml(task, rowIndex, animate)).join('')
    : `<li class="empty small"><span class="empty-icon">🌸</span>All caught up!</li>`;
  const completedRowsHtml = settings.showDone ? completedTasks.map((task, rowIndex) => taskRowHtml(task, rowIndex, animate)).join('') : '';
  const existingCompletedLine = list.querySelector('.completed-line');
  if (completedTasks.length && existingCompletedLine) {
    const previousCompletedLineTop = existingCompletedLine.getBoundingClientRect().top;
    [...list.children].filter((child) => child !== existingCompletedLine).forEach((child) => child.remove());
    existingCompletedLine.insertAdjacentHTML('beforebegin', openRowsHtml);
    existingCompletedLine.insertAdjacentHTML('afterend', completedRowsHtml);
    existingCompletedLine.querySelector('.completed-count').textContent = completedTasks.length;
    existingCompletedLine.classList.toggle('open', settings.showDone);
    if (animate) glideFromOffset(existingCompletedLine, 'Y', previousCompletedLineTop - existingCompletedLine.getBoundingClientRect().top, ROW_GLIDE_MS);
  } else {
    list.innerHTML = openRowsHtml + (completedTasks.length ? completedLineHtml(completedTasks.length) + completedRowsHtml : '');
  }
  if (previousRowTops) glideRowsFrom(previousRowTops);
}
const completedLineHtml = (completedCount) => `<li class="completed-line ${settings.showDone ? 'open' : ''}"><button id="completedToggle" class="completed-toggle-button">
      <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>Completed<span class="completed-count">${completedCount}</span></button>
      <button class="clear-completed-button" title="Clear completed in this list">${ICONS.broom}</button></li>`;
export function fadeOutRow(row, afterFade) {
  row.style.height = row.offsetHeight + 'px';
  row.classList.add('leaving');
  setTimeout(afterFade, ROW_LEAVE_MS);
}
let resortTimer;
export function scheduleResort(taskId, delay = 0) {
  clearTimeout(resortTimer);
  resortTimer = setTimeout(() => {
    const task = getTask(taskId);
    const row = getTaskRow(taskId);
    const rowWillBeHidden = task && row && isDone(task) && !settings.showDone;
    if (rowWillBeHidden) fadeOutRow(row, () => renderTaskList({ animate: true }));
    else renderTaskList({ animate: true });
  }, delay);
}
export function rerenderTaskRow(taskId) {
  const task = getTask(taskId);
  const row = getTaskRow(taskId);
  if (!task || !row) return;
  const template = document.createElement('div');
  template.innerHTML = taskRowHtml(task, 0, true).trim();
  row.replaceWith(template.firstChild);
}
const taskListElement = select('#taskList');
const canReorderOnto = (dragged, target) =>
  target !== dragged &&
  !isDone(dragged) &&
  target.status === dragged.status &&
  priorityOf(target) === priorityOf(dragged);
let taskRowReordering = null;
export const getDraggedTask = () => taskRowReordering.getDraggedItem();
export const endTaskDrag = () => taskRowReordering.endDrag();
function enableTaskRowReordering() {
  taskRowReordering = enableRowReordering({
    list: taskListElement,
    rowSelector: '.task',
    getItems: () => state.tasks,
    findItem: getTask,
    canReorder: canReorderOnto,
    onReorder: (task, taskToFollow) => {
      recordChange({ type: 'taskMoved', taskId: task.id, afterTaskId: taskToFollow?.id ?? null });
      refreshAfterChange({ animateList: true });
    },
    onDragEnd: clearTabDropIntoMarks,
  });
}

export function initTaskListView() {
  taskListElement.addEventListener('click', (event) => {
    if (event.target.closest('#completedToggle')) {
      settings.showDone = !settings.showDone;
      saveSettings();
      return renderTaskList({ animate: true });
    }
    if (event.target.closest('.clear-completed-button')) return clearCompleted();
    const row = event.target.closest('.task');
    if (!row) return;
    const taskId = row.dataset.id;
    if (event.target.closest('.checkbox')) return toggleTaskDone(taskId);
    if (event.target.closest('.delete-button')) return deleteTask(taskId);
    const statusPill = event.target.closest('.status-pill');
    if (statusPill) return showStatusMenu(statusPill, getTask(taskId));
    if (openTaskId === taskId) closeDetail();
    else openDetail(taskId);
  });
  taskListElement.addEventListener('contextmenu', (event) => {
    const row = event.target.closest('.task');
    if (!row) return;
    event.preventDefault();
    showTaskMenu(row.dataset.id, { x: event.clientX, y: event.clientY });
  });
  enableTaskRowReordering();
}
