import { popCheckbox } from './celebration-effects.js';
import { select } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { isOverdue } from './overdue-tasks.js';
import { renderProgressSummary } from './progress-summary.js';
import { parseQuickAddText } from './quick-add-parser.js';
import { deselectTasks, isTaskSelected, openDetail, refreshDetail, renderDateTime, renderDetailPriority, renderDetailStatus, selectTasks } from './task-detail-panel.js';
import { fadeOutRows, getTaskRow, renderTaskList, updateTaskRow, scheduleResort, statusPillHtml } from './task-list-view.js';
import { createId, getCategory, getTask, idBeforeIndex, isDone, lastIdOf, recordChange, state } from './task-store.js';
import { showToast, showToastStartingWithLink } from './toast.js';
import { refreshAfterChange } from './view-refresh.js';

const TOAST_TITLE_MAX_CHARS = 28;
const RESORT_DELAY_AFTER_DONE_MS = 650;
const RESORT_DELAY_AFTER_CHANGE_MS = 150;

const isBulk = (taskIds) => taskIds.length > 1;
const taskCountText = (count) => `${count} ${count === 1 ? 'task' : 'tasks'}`;
const tasksInStoredOrder = (taskIds) => state.tasks.filter((task) => taskIds.includes(task.id));

function fieldsBeforeChange(taskIds, fieldNames) {
  return new Map(taskIds.map((taskId) => {
    const task = getTask(taskId);
    return [taskId, Object.fromEntries(fieldNames.map((fieldName) => [fieldName, task[fieldName]]))];
  }));
}

function offerUndoOfUpdate(taskIds, fieldsBeforeByTaskId) {
  showToast(`Updated ${taskCountText(taskIds.length)}`, () => {
    const stillExisting = [...fieldsBeforeByTaskId].filter(([taskId]) => getTask(taskId));
    stillExisting.forEach(([taskId, fields]) => recordChange({ type: 'taskUpdated', taskId, fields }));
    refreshAfterChange({ animateList: true });
    refreshDetail();
  });
}

export function changeTasksStatus(taskIds, status) {
  const changedTaskIds = taskIds.filter((taskId) => getTask(taskId).status !== status);
  if (!changedTaskIds.length) return;
  const fieldsBefore = fieldsBeforeChange(changedTaskIds, ['status', 'doneAt']);
  const nowDone = status === 'done';
  changedTaskIds.forEach((taskId) => {
    const wasDone = isDone(getTask(taskId));
    recordChange({ type: 'taskUpdated', taskId, fields: { status, doneAt: nowDone ? Date.now() : null } });
    const row = getTaskRow(taskId);
    if (!row) return;
    row.classList.toggle('done', nowDone);
    if (nowDone !== wasDone) popCheckbox(row.querySelector('.checkbox'), nowDone);
    row.querySelector('.status-pill').outerHTML = statusPillHtml(status, 'swap');
  });
  if (changedTaskIds.some(isTaskSelected)) renderDetailStatus();
  renderProgressSummary(nowDone);
  scheduleResort(changedTaskIds, nowDone ? RESORT_DELAY_AFTER_DONE_MS : RESORT_DELAY_AFTER_CHANGE_MS);
  if (isBulk(taskIds)) offerUndoOfUpdate(taskIds, fieldsBefore);
}

export function toggleTasksDone(taskIds) {
  const allDone = taskIds.every((taskId) => isDone(getTask(taskId)));
  changeTasksStatus(taskIds, allDone ? 'todo' : 'done');
}

function warnIfOverdue(taskIds) {
  const overdueTaskIds = taskIds.filter((taskId) => isOverdue(getTask(taskId)));
  if (overdueTaskIds.length === 1) showToastStartingWithLink('This task', 'is already overdue', () => openDetail(overdueTaskIds[0]));
  if (overdueTaskIds.length > 1) showToastStartingWithLink(taskCountText(overdueTaskIds.length), 'are already overdue', () => selectTasks(overdueTaskIds));
  return overdueTaskIds.length > 0;
}

export function setTasksSchedule(taskIds, fields) {
  const fieldsBefore = fieldsBeforeChange(taskIds, Object.keys(fields));
  taskIds.forEach((taskId) => {
    recordChange({ type: 'taskUpdated', taskId, fields });
    updateTaskRow(taskId);
  });
  renderDateTime();
  scheduleResort(taskIds, RESORT_DELAY_AFTER_CHANGE_MS);
  const warnedAboutOverdue = warnIfOverdue(taskIds);
  if (isBulk(taskIds) && !warnedAboutOverdue) offerUndoOfUpdate(taskIds, fieldsBefore);
}

export function setTasksPriority(taskIds, priority) {
  const changedTaskIds = taskIds.filter((taskId) => getTask(taskId).priority !== priority);
  if (!changedTaskIds.length) return;
  const fieldsBefore = fieldsBeforeChange(changedTaskIds, ['priority']);
  changedTaskIds.forEach((taskId) => {
    recordChange({ type: 'taskUpdated', taskId, fields: { priority } });
    updateTaskRow(taskId);
  });
  if (changedTaskIds.some(isTaskSelected)) renderDetailPriority();
  scheduleResort(changedTaskIds, RESORT_DELAY_AFTER_CHANGE_MS);
  if (isBulk(taskIds)) offerUndoOfUpdate(taskIds, fieldsBefore);
}

function addTask(text) {
  const { title, time, date, priority } = parseQuickAddText(text);
  const task = {
    id: createId(), categoryId: settings.activeCategoryId, title, time, status: 'todo', date,
    description: '', priority, subtasks: [], notes: '', createdAt: Date.now(),
  };
  recordChange({ type: 'taskAdded', task, afterTaskId: lastIdOf(state.tasks) });
  refreshAfterChange({ animateList: true });
  getTaskRow(task.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  warnIfOverdue([task.id]);
}

function restoreDeletedTasks(removedTasks, tasksBeforeDelete, { animateList }) {
  removedTasks.forEach((task) => recordChange({ type: 'taskAdded', task, afterTaskId: idBeforeIndex(tasksBeforeDelete, tasksBeforeDelete.indexOf(task)) }));
  refreshAfterChange({ animateList });
}

export function deleteTasks(taskIds) {
  const tasksBeforeDelete = state.tasks.slice();
  const removedTasks = tasksInStoredOrder(taskIds);
  removedTasks.forEach((task) => recordChange({ type: 'taskDeleted', taskId: task.id }));
  deselectTasks(taskIds);
  const visibleRows = taskIds.map(getTaskRow).filter(Boolean);
  const rerender = () => { renderTaskList({ animate: true }); renderProgressSummary(); };
  if (visibleRows.length) fadeOutRows(visibleRows, rerender); else rerender();
  const message = isBulk(taskIds) ? `Deleted ${taskCountText(removedTasks.length)}` : `Deleted “${removedTasks[0].title.slice(0, TOAST_TITLE_MAX_CHARS)}”`;
  showToast(message, () => restoreDeletedTasks(removedTasks, tasksBeforeDelete, { animateList: true }));
}

export function duplicateTasks(taskIds) {
  tasksInStoredOrder(taskIds).forEach((task) => {
    const copy = { ...structuredClone(task), id: createId(), title: task.title + ' (copy)', status: 'todo', doneAt: null, createdAt: Date.now() };
    copy.subtasks.forEach((subtask) => (subtask.id = createId()));
    recordChange({ type: 'taskAdded', task: copy, afterTaskId: task.id });
  });
  refreshAfterChange({ animateList: true });
}

export function moveTasksToCategory(taskIds, categoryId) {
  tasksInStoredOrder(taskIds).forEach(({ id: taskId }) => {
    recordChange({ type: 'taskUpdated', taskId, fields: { categoryId } });
    const lastTaskId = lastIdOf(state.tasks);
    if (lastTaskId !== taskId) recordChange({ type: 'taskMoved', taskId, afterTaskId: lastTaskId });
  });
  deselectTasks(taskIds);
  refreshAfterChange({ animateList: true });
  const category = getCategory(categoryId);
  showToast(`Moved to ${category.icon} ${category.name}`);
}

export function clearCompleted() {
  const isCompletedInCurrentCategory = (task) => task.categoryId === settings.activeCategoryId && isDone(task);
  const removedTasks = state.tasks.filter(isCompletedInCurrentCategory);
  const tasksBeforeDelete = state.tasks.slice();
  removedTasks.forEach((task) => recordChange({ type: 'taskDeleted', taskId: task.id }));
  deselectTasks(removedTasks.map((task) => task.id));
  refreshAfterChange();
  showToast(`Cleared ${removedTasks.length} completed`, () => restoreDeletedTasks(removedTasks, tasksBeforeDelete, { animateList: false }));
}

export const focusAddTaskInput = () => select('#addTaskInput').focus();

export function initAddTaskForm() {
  select('#addTaskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = select('#addTaskInput');
    if (!input.value.trim()) return;
    addTask(input.value);
    input.value = '';
  });
}
