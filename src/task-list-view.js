import { glideFromOffset } from './animation-timing.js';
import { clearTabDropIntoMarks } from './category-tabs.js';
import { formatDateForDisplay, formatTimeForDisplay, todayIsoDate } from './date-time-format.js';
import { elementFromHtml, select } from './element-helpers.js';
import { escapeHtml } from './html-escaping.js';
import { ICONS } from './icons.js';
import { enableRowReordering, orderAfterDrop } from './list-reordering.js';
import { saveSettings, settings } from './machine-settings.js';
import { isOverdue, refreshWhenNextTaskIsOverdue } from './overdue-tasks.js';
import { clearCompleted, deleteTasks, toggleTasksDone } from './task-actions.js';
import { closeDetail, isTaskSelected, openDetail, openTaskId, selectRangeTo, tasksActedOnFrom, toggleTaskSelected } from './task-detail-panel.js';
import { priorityDotHtml, showStatusMenu, showTaskMenu } from './task-menus.js';
import { PRIORITIES, STATUSES, getCurrentCategoryTasks, getTask, isDone, priorityOf, recordChange } from './task-store.js';
import { sortOpenTasks } from './task-sorting.js';
import { refreshAfterChange } from './view-refresh.js';

export const getTaskRow = (id) => document.querySelector(`.task[data-id="${id}"]`);
export const EMPTY_LIST_HTML = `<li class="empty"><span class="empty-icon">🌱</span>Nothing here yet.<br/>Add your first task below.</li>`;
const ROW_GLIDE_MS = 420;
const ROW_LEAVE_MS = 260;
export function statusPillHtml(status, extraClass = '') {
  return `<button class="status-pill status-${status} ${extraClass}"><span class="status-dot"></span>${STATUSES[status].label}</button>`;
}
const VISIBLE_CHARACTER = /[^\s\p{Z}\p{Cc}\p{Cf}]/u;
const hasVisibleText = (text) => VISIBLE_CHARACTER.test(text);
const cssPixels = (style, property) => parseFloat(style.getPropertyValue(property));
const layoutWidth = (element) => cssPixels(getComputedStyle(element), 'width');
function deleteButtonWidthDifferenceWhenShown(row) {
  const deleteButton = row.querySelector('.delete-button');
  const currentWidth = layoutWidth(deleteButton) + cssPixels(getComputedStyle(deleteButton), 'margin-left');
  const rowStyle = getComputedStyle(row);
  const shownWidth = cssPixels(rowStyle, '--delete-button-shown-width') + cssPixels(rowStyle, '--delete-button-shown-margin');
  return shownWidth - currentWidth;
}
function singleLineWidth(infoLine) {
  const items = [...infoLine.children];
  const gapsWidth = cssPixels(getComputedStyle(infoLine), 'column-gap') * (items.length - 1);
  return items.reduce((width, item) => width + layoutWidth(item), gapsWidth);
}
function placeWhenItem(row) {
  const whenItem = row.querySelector('.meta-when');
  if (!whenItem?.previousElementSibling) return;
  whenItem.classList.remove('on-next-line');
  const widthWithDeleteButtonShown = layoutWidth(row.querySelector('.task-body')) - deleteButtonWidthDifferenceWhenShown(row);
  whenItem.classList.toggle('on-next-line', singleLineWidth(whenItem.parentElement) > widthWithDeleteButtonShown);
}
const placeWhenItemsInTaskList = () => taskListElement.querySelectorAll(':scope > .task').forEach(placeWhenItem);
function taskRowHtml(task) {
  const completedSubtasks = task.subtasks.filter((subtask) => subtask.done).length;
  const metaItems = [];
  const priority = priorityOf(task);
  if (priority !== 'none') metaItems.push(`<span class="meta-item">${priorityDotHtml(priority)}${PRIORITIES[priority].label}</span>`);
  if (task.subtasks.length) metaItems.push(`<span class="meta-item subtasks-progress">${ICONS.subtasks}${completedSubtasks}/${task.subtasks.length}</span>`);
  if (hasVisibleText(task.notes) || hasVisibleText(task.description)) metaItems.push(`<span class="meta-item notes-indicator">${ICONS.notes}</span>`);
  const shownDate = task.date && task.date !== todayIsoDate() ? formatDateForDisplay(task.date) : '';
  const when = [shownDate, formatTimeForDisplay(task.time)].filter(Boolean).join(', ');
  if (when) metaItems.push(`<span class="${isOverdue(task) ? 'meta-item meta-when overdue' : 'meta-item meta-when'}">${escapeHtml(when)}</span>`);
  return `
    <li class="task ${isDone(task) ? 'done' : ''} ${isTaskSelected(task.id) ? 'selected' : ''}" data-id="${task.id}" draggable="true">
      <button class="checkbox" title="Complete">${ICONS.check}</button>
      <div class="task-body">
        <div class="task-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">${metaItems.join('')}</div>
      </div>
      ${statusPillHtml(task.status)}
      <button class="delete-button" title="Delete">${ICONS.close}</button>
    </li>`;
}
const ALL_CAUGHT_UP_HTML = `<li class="empty small"><span class="empty-icon">🌸</span>All caught up!</li>`;
const COMPLETED_LINE_HTML = `<li class="completed-line"><button id="completedToggle" class="completed-toggle-button">
      <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>Completed<span class="completed-count"></span></button>
      <button class="clear-completed-button" title="Clear completed in this list">${ICONS.broom}</button></li>`;
function createTaskRow(task, rowIndex) {
  const row = elementFromHtml(taskRowHtml(task));
  row.style.setProperty('--row-index', rowIndex);
  return row;
}
function applyTaskToRow(row, task) {
  const freshRow = elementFromHtml(taskRowHtml(task));
  row.classList.toggle('done', isDone(task));
  row.classList.toggle('selected', isTaskSelected(task.id));
  const body = row.querySelector('.task-body');
  const freshBody = freshRow.querySelector('.task-body');
  if (!body.isEqualNode(freshBody)) body.replaceWith(freshBody);
  const pill = row.querySelector('.status-pill');
  if (!pill.classList.contains(`status-${task.status}`)) pill.replaceWith(freshRow.querySelector('.status-pill'));
}
function completedLineFor(list, completedCount) {
  const line = list.querySelector(':scope > .completed-line') ?? elementFromHtml(COMPLETED_LINE_HTML);
  line.querySelector('.completed-count').textContent = completedCount;
  line.classList.toggle('open', settings.showDone);
  return line;
}
function arrangeListChildren(list, children) {
  const wantedChildren = new Set(children);
  [...list.children].filter((child) => !wantedChildren.has(child)).forEach((child) => child.remove());
  children.forEach((child, childIndex) => {
    const childInPlace = list.children[childIndex] ?? null;
    if (childInPlace === child) return;
    if (child.isConnected) list.moveBefore(child, childInPlace);
    else list.insertBefore(child, childInPlace);
  });
}
function measureChildTops(list) {
  return new Map([...list.children].map((child) => [child, child.getBoundingClientRect().top]));
}
function glideChildrenFrom(previousTops) {
  previousTops.forEach((previousTop, child) => {
    if (child.isConnected) glideFromOffset(child, 'Y', previousTop - child.getBoundingClientRect().top, ROW_GLIDE_MS);
  });
}
export function renderTaskList({ animate = false } = {}) {
  const list = select('#taskList');
  const categoryTasks = getCurrentCategoryTasks();
  refreshWhenNextTaskIsOverdue(categoryTasks, renderTaskList);
  if (!categoryTasks.length) {
    list.innerHTML = EMPTY_LIST_HTML;
    return;
  }
  const previousTops = animate ? measureChildTops(list) : null;
  const openTasks = sortOpenTasks(categoryTasks);
  const completedTasks = categoryTasks.filter(isDone).sort((first, second) => (second.doneAt || 0) - (first.doneAt || 0));
  const existingRows = new Map([...list.querySelectorAll(':scope > .task')].map((row) => [row.dataset.id, row]));
  const rowFor = (task, rowIndex) => {
    const existingRow = existingRows.get(task.id);
    if (!existingRow) return createTaskRow(task, rowIndex);
    applyTaskToRow(existingRow, task);
    return existingRow;
  };
  const openChildren = openTasks.length ? openTasks.map(rowFor) : [list.querySelector(':scope > .empty.small') ?? elementFromHtml(ALL_CAUGHT_UP_HTML)];
  const completedChildren = completedTasks.length ? [completedLineFor(list, completedTasks.length)] : [];
  const completedRows = completedTasks.length && settings.showDone ? completedTasks.map(rowFor) : [];
  arrangeListChildren(list, [...openChildren, ...completedChildren, ...completedRows]);
  placeWhenItemsInTaskList();
  if (previousTops) glideChildrenFrom(previousTops);
}
export function fadeOutRows(rows, afterFade) {
  rows.forEach((row) => {
    row.style.height = row.offsetHeight + 'px';
    row.classList.add('leaving');
  });
  setTimeout(afterFade, ROW_LEAVE_MS);
}
let resortTimer;
export function scheduleResort(taskIds, delay = 0) {
  clearTimeout(resortTimer);
  resortTimer = setTimeout(() => {
    const willBeHidden = (taskId) => {
      const task = getTask(taskId);
      return task && isDone(task) && !settings.showDone;
    };
    const rowsToHide = taskIds.filter(willBeHidden).map(getTaskRow).filter(Boolean);
    if (rowsToHide.length) fadeOutRows(rowsToHide, () => renderTaskList({ animate: true }));
    else renderTaskList({ animate: true });
  }, delay);
}
export const markSelectedRows = () => taskListElement.querySelectorAll(':scope > .task').forEach((row) => row.classList.toggle('selected', isTaskSelected(row.dataset.id)));
export function updateTaskRow(taskId) {
  const row = getTaskRow(taskId);
  if (!row) return;
  applyTaskToRow(row, getTask(taskId));
  placeWhenItem(row);
}
const taskListElement = select('#taskList');
const visibleOpenTasks = () => sortOpenTasks(getCurrentCategoryTasks());
const visibleTaskIds = () => [...taskListElement.querySelectorAll(':scope > .task')].map((row) => row.dataset.id);
const tasksMovedWith = (dragged) => tasksActedOnFrom(dragged.id).map(getTask);
const orderAfterTaskDrop = (dragged, target) => orderAfterDrop(visibleOpenTasks(), dragged, target, tasksMovedWith(dragged));
function sortKeepsDropPlace(dragged, target) {
  const tasksAfterDrop = orderAfterTaskDrop(dragged, target);
  return sortOpenTasks(tasksAfterDrop).every((task, index) => task === tasksAfterDrop[index]);
}
function canReorderOnto(dragged, target) {
  const movedTasks = tasksMovedWith(dragged);
  return !movedTasks.includes(target) &&
    !movedTasks.some(isDone) &&
    !isDone(target) &&
    sortKeepsDropPlace(dragged, target);
}
function arrangeByDrop(dragged, target) {
  const arrangedTasks = orderAfterTaskDrop(dragged, target);
  recordChange({ type: 'tasksArranged', taskIds: arrangedTasks.map((arrangedTask) => arrangedTask.id) });
}
let taskRowReordering = null;
export const getDraggedTask = () => taskRowReordering.getDraggedItem();
export const endTaskDrag = () => taskRowReordering.endDrag();
function enableTaskRowReordering() {
  taskRowReordering = enableRowReordering({
    list: taskListElement,
    rowSelector: '.task',
    getItems: visibleOpenTasks,
    findItem: getTask,
    canReorder: canReorderOnto,
    onReorder: (dragged, dropTarget) => {
      arrangeByDrop(dragged, dropTarget);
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
    if (event.target.closest('.checkbox')) return toggleTasksDone(tasksActedOnFrom(taskId));
    if (event.target.closest('.delete-button')) return deleteTasks(tasksActedOnFrom(taskId));
    const statusPill = event.target.closest('.status-pill');
    if (statusPill) return showStatusMenu(statusPill, tasksActedOnFrom(taskId));
    if (event.ctrlKey || event.metaKey) return toggleTaskSelected(taskId);
    if (event.shiftKey) return selectRangeTo(taskId, visibleTaskIds());
    if (openTaskId === taskId) closeDetail();
    else openDetail(taskId);
  });
  taskListElement.addEventListener('mousedown', (event) => {
    const isRangeSelectOnRow = event.shiftKey && event.target.closest('.task');
    if (isRangeSelectOnRow) event.preventDefault();
  });
  taskListElement.addEventListener('contextmenu', (event) => {
    const row = event.target.closest('.task');
    if (!row) return;
    event.preventDefault();
    const taskIds = tasksActedOnFrom(row.dataset.id);
    showTaskMenu(taskIds, { x: event.clientX, y: event.clientY }, { offerOpenDetails: taskIds.length === 1 });
  });
  enableTaskRowReordering();
  new ResizeObserver(placeWhenItemsInTaskList).observe(taskListElement);
}
