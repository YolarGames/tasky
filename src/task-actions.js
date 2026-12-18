import { popCheckbox } from './celebration-effects.js';
import { select } from './element-helpers.js';
import { settings } from './machine-settings.js';
import { isOverdue } from './overdue-tasks.js';
import { renderProgressSummary } from './progress-summary.js';
import { parseQuickAddText } from './quick-add-parser.js';
import { closeDetail, openDetail, openTaskId, renderDetailPriority, renderDetailStatus } from './task-detail-panel.js';
import { fadeOutRow, getTaskRow, renderTaskList, updateTaskRow, scheduleResort, statusPillHtml } from './task-list-view.js';
import { createId, getCategory, getTask, idBeforeIndex, isDone, lastIdOf, recordChange, state } from './task-store.js';
import { showToast, showToastStartingWithLink } from './toast.js';
import { refreshAfterChange } from './view-refresh.js';

const TOAST_TITLE_MAX_CHARS = 28;
const RESORT_DELAY_AFTER_DONE_MS = 650;
export const RESORT_DELAY_AFTER_CHANGE_MS = 150;
export function changeTaskStatus(taskId, status) {
  const task = getTask(taskId);
  if (task.status === status) return;
  const wasDone = isDone(task);
  const nowDone = status === 'done';
  recordChange({ type: 'taskUpdated', taskId, fields: { status, doneAt: nowDone ? Date.now() : null } });
  const row = getTaskRow(taskId);
  if (row) {
    row.classList.toggle('done', nowDone);
    if (nowDone !== wasDone) popCheckbox(row.querySelector('.checkbox'), nowDone);
    row.querySelector('.status-pill').outerHTML = statusPillHtml(status, 'swap');
  }
  if (openTaskId === taskId) renderDetailStatus();
  renderProgressSummary(nowDone);
  scheduleResort(taskId, nowDone ? RESORT_DELAY_AFTER_DONE_MS : RESORT_DELAY_AFTER_CHANGE_MS);
}
export function warnIfOverdue(taskId) {
  if (isOverdue(getTask(taskId))) showToastStartingWithLink('This task', 'is already overdue', () => openDetail(taskId));
}
export const toggleTaskDone = (taskId) => changeTaskStatus(taskId, isDone(getTask(taskId)) ? 'todo' : 'done');
function addTask(text) {
  const { title, time, date, priority } = parseQuickAddText(text);
  const task = {
    id: createId(), categoryId: settings.activeCategoryId, title, time, status: 'todo', date,
    description: '', priority, subtasks: [], notes: '', createdAt: Date.now(),
  };
  recordChange({ type: 'taskAdded', task, afterTaskId: lastIdOf(state.tasks) });
  refreshAfterChange({ animateList: true });
  getTaskRow(task.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  warnIfOverdue(task.id);
}
export function deleteTask(taskId) {
  const index = state.tasks.findIndex((task) => task.id === taskId);
  const removedTask = state.tasks[index];
  const afterTaskId = idBeforeIndex(state.tasks, index);
  recordChange({ type: 'taskDeleted', taskId });
  if (openTaskId === taskId) closeDetail();
  const row = getTaskRow(taskId);
  const rerender = () => { renderTaskList({ animate: true }); renderProgressSummary(); };
  if (row) fadeOutRow(row, rerender); else rerender();
  showToast(`Deleted “${removedTask.title.slice(0, TOAST_TITLE_MAX_CHARS)}”`, () => {
    recordChange({ type: 'taskAdded', task: removedTask, afterTaskId });
    refreshAfterChange({ animateList: true });
  });
}
export function duplicateTask(taskId) {
  const task = getTask(taskId);
  const copy = { ...structuredClone(task), id: createId(), title: task.title + ' (copy)', status: 'todo', doneAt: null, createdAt: Date.now() };
  copy.subtasks.forEach((subtask) => (subtask.id = createId()));
  recordChange({ type: 'taskAdded', task: copy, afterTaskId: task.id });
  refreshAfterChange({ animateList: true });
}
export function moveTaskToCategory(taskId, categoryId) {
  recordChange({ type: 'taskUpdated', taskId, fields: { categoryId } });
  const lastTaskId = lastIdOf(state.tasks);
  if (lastTaskId !== taskId) recordChange({ type: 'taskMoved', taskId, afterTaskId: lastTaskId });
  if (openTaskId === taskId) closeDetail();
  refreshAfterChange({ animateList: true });
  const category = getCategory(categoryId);
  showToast(`Moved to ${category.icon} ${category.name}`);
}
export function setTaskPriority(taskId, priority) {
  const task = getTask(taskId);
  if (task.priority === priority) return;
  recordChange({ type: 'taskUpdated', taskId, fields: { priority } });
  if (openTaskId === taskId) renderDetailPriority();
  updateTaskRow(taskId);
  scheduleResort(taskId, RESORT_DELAY_AFTER_CHANGE_MS);
}
export function clearCompleted() {
  const isCompletedInCurrentCategory = (task) => task.categoryId === settings.activeCategoryId && isDone(task);
  const removedTasks = state.tasks.filter(isCompletedInCurrentCategory);
  const tasksBefore = state.tasks.slice();
  removedTasks.forEach((task) => recordChange({ type: 'taskDeleted', taskId: task.id }));
  if (openTaskId && !getTask(openTaskId)) closeDetail();
  refreshAfterChange();
  showToast(`Cleared ${removedTasks.length} completed`, () => {
    removedTasks.forEach((task) => recordChange({ type: 'taskAdded', task, afterTaskId: idBeforeIndex(tasksBefore, tasksBefore.indexOf(task)) }));
    refreshAfterChange();
  });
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
